"use client";

import { use, useEffect, useState } from "react";
import { GameState } from "@/lib/types/game";
import { getGameStateAction } from "@/lib/actions/game";
import { PhaseDisplay } from "@/components/game/PhaseDisplay";
import { NarrativeDisplay } from "@/components/game/NarrativeDisplay";
import { PlayerHud } from "@/components/game/PlayerHud";
import { PartySidebar } from "@/components/game/PartySidebar";
import { ActionPanel } from "@/components/game/ActionPanel";
import { DiceRoller } from "@/components/game/DiceRoller";
import { BottomMapPanel } from "@/components/game/BottomMapPanel";
import { Loader2 } from "lucide-react";
import { entityToCharacter } from "@/lib/game/entityHelpers";
import { WorldEntity, ItemData, SpellData, NPCData, isNPCEntity } from "@/lib/types/entity";
import { MerchantTradeModal } from "@/components/MerchantTradeModal";
import { useMerchantTrade } from "@/lib/hooks/useMerchantTrade";
import { ShoppingBag } from "lucide-react";

export default function GamePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: campaignId } = use(params);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Processing State
  const [isProcessing, setIsProcessing] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);

  // Mock current user - in reality this comes from auth
  // We grab the first player in turn order for simulation
  const currentUserCharacterId = gameState?.turnOrder[0];

  useEffect(() => {
    const fetchState = async () => {
      // Don't poll while processing an action to avoid state jitter
      if (isProcessing) return;
      
      const state = await getGameStateAction(campaignId);
      setGameState(state);
      setLoading(false);
    };
    fetchState();

    // Poll for updates
    const interval = setInterval(fetchState, 3000);
    return () => clearInterval(interval);
  }, [campaignId, isProcessing]);

  // Timer Effect
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isProcessing) {
      const startTime = Date.now();
      timer = setInterval(() => {
        setElapsedTime((Date.now() - startTime) / 1000);
      }, 100);
    } else {
      setElapsedTime(0);
    }
    return () => clearInterval(timer);
  }, [isProcessing]);

  // AUTO-TRIGGER NARRATION for INIT phase
  useEffect(() => {
    if (gameState?.phase === "INIT" && !isProcessing && !loading) {
      console.log("[PLAYER] Auto-triggering initial narration...");
      handleAction("."); // Empty action to trigger DM opening
    }
  }, [gameState?.phase, isProcessing, loading]);

  const handleAction = async (actionText: string) => {
    if (isProcessing) return;
    setIsProcessing(true);
    
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: actionText, characterId: currentUserCharacterId }],
          campaignId,
          characterId: currentUserCharacterId,
        }),
      });

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let done = false;
      let buffer = "";

      while (!done) {
        const { value, done: doneReading } = await reader.read();
        done = doneReading;
        if (value) {
            const chunkValue = decoder.decode(value, { stream: true });
            buffer += chunkValue;
        }
      }
      
      const state = await getGameStateAction(campaignId);
      setGameState(state);

      // AUTOMATIC TRADE MODAL TRIGGER
      // If the AI response contains a TRADE intent signal, open the modal for the user
      try {
        const jsonMatch = buffer.match(/__SIGNALS__\n([\s\S]*)/);
        if (jsonMatch && jsonMatch[1]) {
          const signals = JSON.parse(jsonMatch[1]);
          if (signals.intent?.intent === "trade" && state) {
            // Find the nearest merchant to open the modal for
            const currentSceneId = state.scene.location;
            const merchant = Object.values(state.entities).find(e => 
              isNPCEntity(e) && 
              (e.data as NPCData).locationId === currentSceneId && 
              ((e.data as NPCData).stockInventoryId || (e.data as NPCData).occupation?.toLowerCase().includes("merchant"))
            );
            
            if (merchant) {
              console.log("[PLAYER] Auto-triggering Trade Modal for merchant:", merchant.id);
              openTrade(merchant.id);
            }
          }
        }
      } catch (e) {
        console.warn("Failed to parse signals for trade trigger:", e);
      }

    } catch (error) {
      console.error("Action error:", error);
      alert("Failed to process action. See console.");
    } finally {
      setIsProcessing(false);
    }
  };

  // Merchant Integration
  const { tradeState, openTrade, closeTrade, handleBuy, handleSell } = useMerchantTrade(
    gameState,
    handleAction
  );

  // Find if there's a merchant in the current scene
  const merchantInScene = gameState ? Object.values(gameState.entities).find(e => 
    isNPCEntity(e) && 
    (e.data as NPCData).locationId === gameState.scene.location && 
    (e.data as NPCData).occupation === "merchant"
  ) : null;

  if (loading)
    return (
      <div className="h-screen bg-black flex items-center justify-center text-white">
        <Loader2 className="animate-spin" /> Loading Realm...
      </div>
    );
  if (!gameState || !currentUserCharacterId)
    return (
      <div className="h-screen bg-black flex items-center justify-center text-red-500">
        Game Not Found
      </div>
    );

  const currentEntity = gameState.entities[currentUserCharacterId];
  if (!currentEntity) return <div>Character Error</div>;

  const currentPlayer = entityToCharacter(currentEntity, gameState);

  // Extract entities & Convert for UI
  const characters = gameState.turnOrder
    .map((id) => gameState.entities[id])
    .filter(Boolean)
    .map((e) => entityToCharacter(e, gameState));

  const inventory = (currentPlayer.inventoryIds
    ?.map((id) => gameState.entities[id])
    .filter(Boolean) || []) as Array<WorldEntity & { data: ItemData }>;
  const spells = (currentPlayer.knownSpellIds
    ?.map((id) => gameState.entities[id])
    .filter(Boolean) || []) as Array<WorldEntity & { data: SpellData }>;

  const handleTravel = async (nodeId: string) => {
    try {
      const { travelToSceneAction } = await import("@/lib/actions/game");
      const result = await travelToSceneAction(campaignId, nodeId);
      if (result.error) {
        // Handle engine-level rejection (e.g. not enough turns)
        console.error("Travel Error:", result.error);
        alert(result.error);
      } else {
        setGameState(result.newState);
      }
    } catch (err) {
      console.error("Failed to travel:", err);
    }
  };


  return (
    <div className="h-screen bg-slate-950 text-slate-100 flex overflow-hidden">
      {/* Sidebar */}
      <PartySidebar
        characters={characters}
        activeCharacterId={gameState.activeCharacterId || ""}
        currentTurnId={gameState.activeCharacterId}
      />

      <div className="flex-1 flex flex-col relative">
        {/* Phase Header */}
        <PhaseDisplay
          phase={gameState.phase}
          turnOrder={gameState.turnOrder}
          activeCharacterId={gameState.activeCharacterId}
          characters={characters}
        />

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-32">
          <NarrativeDisplay
            messages={[
              {
                id: "1",
                role: "narrator",
                content:
                  gameState.scene.description || "The adventure begins...",
                timestamp: Date.now(),
              },
              ...gameState.campaignSeed.worldEvents.map(
                (evt: string, i: number) => ({
                  id: `seed-${i}`,
                  role: "system" as const,
                  content: evt,
                  timestamp: Date.now(),
                })
              ),
              ...(isProcessing ? [{
                 id: "processing",
                 role: "system" as const,
                 content: `Thinking... (${elapsedTime.toFixed(1)}s)`,
                 timestamp: Date.now()
              }] : []),
              {
                id: "2",
                role: "assistant", // Using assistant for generic prompt
                content: "What would you like to do?",
                timestamp: Date.now(),
              },
            ]}
            isTyping={isProcessing}
          />
        </div>

        {/* Bottom UI (Actions + Map Overlay) */}
        <div className="absolute bottom-0 left-0 right-0 flex flex-col pointer-events-none z-40">
          {/* Action Area */}
          <div className="p-4 bg-gradient-to-t from-slate-950 via-slate-950 to-transparent pointer-events-auto">
             {/* Timer Banner */}
             {isProcessing && (
                <div className="text-center mb-2 text-indigo-400 font-mono text-sm animate-pulse">
                   Processing Action... {elapsedTime.toFixed(1)}s
                </div>
             )}
            <div className="max-w-4xl mx-auto flex gap-4 items-end">
              <div className="flex-1">
                <ActionPanel
                  phase={gameState.phase}
                  choices={["Look around", "Check inventory", "Move forward"]}
                  onActionSubmit={handleAction}
                  isMyTurn={
                    currentUserCharacterId === gameState.activeCharacterId && !isProcessing
                  }
                  inputValue=""
                  onInputChange={() => {}}
                />
              </div>

              {/* Trade Trigger */}
              {merchantInScene && (
                <button
                  onClick={() => openTrade(merchantInScene.id)}
                  className="px-6 py-4 bg-amber-600 hover:bg-amber-500 text-white rounded-2xl font-bold flex flex-col items-center gap-1 transition-all shadow-lg shadow-amber-900/20 active:scale-95 border border-amber-500/50 group"
                >
                  <ShoppingBag className="w-5 h-5 group-hover:scale-110 transition-transform" />
                  <span className="text-[10px] uppercase tracking-widest">Trade</span>
                </button>
              )}

              {/* Dice Roller Overlay */}
              {gameState.pendingRolls.length > 0 && (
                <div className="absolute bottom-24 right-4 z-50">
                  <DiceRoller
                    roll={gameState.pendingRolls[0]}
                    onComplete={() => {}}
                    isAutoRoll={false}
                    setIsAutoRoll={() => {}}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Tactical Map Panel - Now as an overlay at the very bottom */}
          <div className="pointer-events-auto relative">
            <BottomMapPanel 
              entities={gameState.entities} 
              currentLocationId={gameState.scene.location} 
              onTravel={handleTravel}
              showAll={false}
            />
          </div>
        </div>
      </div>

      {/* Right HUD (Player Sheet) */}
      <PlayerHud
        character={currentPlayer}
        inventory={inventory}
        spells={spells}
      />

      {/* Merchant Modal */}
      {tradeState.merchant && (
        <MerchantTradeModal
          isOpen={tradeState.isOpen}
          onClose={closeTrade}
          merchant={tradeState.merchant}
          merchantInventory={tradeState.merchantInventory}
          playerGold={currentPlayer.gold || 0}
          onBuyItem={handleBuy}
          onSellItem={handleSell}
        />
      )}
    </div>
  );
}
