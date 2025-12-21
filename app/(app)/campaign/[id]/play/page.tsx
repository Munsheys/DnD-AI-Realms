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

  // Mock current user - in reality this comes from auth
  // We grab the first player in turn order for simulation
  const currentUserCharacterId = gameState?.turnOrder[0];

  useEffect(() => {
    const fetchState = async () => {
      const state = await getGameStateAction(campaignId);
      setGameState(state);
      setLoading(false);
    };
    fetchState();

    // Poll for updates
    const interval = setInterval(fetchState, 3000);
    return () => clearInterval(interval);
  }, [campaignId]);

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

  const currentPlayer = entityToCharacter(currentEntity);

  // Extract entities & Convert for UI
  const characters = gameState.turnOrder
    .map((id) => gameState.entities[id])
    .filter(Boolean)
    .map((e) => entityToCharacter(e));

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
              {
                id: "2",
                role: "assistant",
                content: "What would you like to do?",
                timestamp: Date.now(),
              },
            ]}
            isTyping={false}
          />
        </div>

        {/* Bottom UI (Actions + Map Overlay) */}
        <div className="absolute bottom-0 left-0 right-0 flex flex-col pointer-events-none z-40">
          {/* Action Area */}
          <div className="p-4 bg-gradient-to-t from-slate-950 via-slate-950 to-transparent pointer-events-auto">
            <div className="max-w-4xl mx-auto flex gap-4 items-end">
              <div className="flex-1">
                <ActionPanel
                  phase={gameState.phase}
                  choices={["Look around", "Check inventory", "Move forward"]}
                  onActionSubmit={(txt) => console.log(txt)}
                  isMyTurn={
                    currentUserCharacterId === gameState.activeCharacterId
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
