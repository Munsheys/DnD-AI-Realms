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
import { WorldEntity, ItemData, SpellData } from "@/lib/types/entity";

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

  const handleAction = async (actionText: string) => {
    if (isProcessing) return;
    setIsProcessing(true);
    
    // Optimistic UI: Add user message immediately
    const tempMsg = {
        id: "temp-user",
        role: "user" as const,
        content: actionText,
        timestamp: Date.now()
    };
    
    // We can't easily mutate the message list here without state for it, 
    // but the NarrativeDisplay takes props. let's assume valid state updates later.
    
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
        const chunkValue = decoder.decode(value, { stream: true });
        buffer += chunkValue;
        
        // In a real implementation we would stream the text to NarrativeDisplay here
        // For now, we wait for completion or signals
      }
      
      // Force refresh state after action matches
      const state = await getGameStateAction(campaignId);
      setGameState(state);

    } catch (error) {
      console.error("Action error:", error);
      alert("Failed to process action. See console.");
    } finally {
      setIsProcessing(false);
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
    </div>
  );
}
