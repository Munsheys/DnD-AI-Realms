"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LobbyManager } from "@/lib/game/lobbyManager";
import { CampaignConfig } from "@/lib/types/lobby";
import { CharacterOptions } from "@/lib/game/characterCreation";

export default function LobbySystemTest() {
  const [log, setLog] = useState<string[]>([]);
  const managerRef = useRef<LobbyManager | null>(null);
  const [lobbyState, setLobbyState] = useState<any>(null);
  const [gameResult, setGameResult] = useState<any>(null);

  // Form States
  const [hostName, setHostName] = useState("DungeonMaster");
  const [campaignName, setCampaignName] = useState("The Lost Mines");

  const addLog = (message: string) => {
    setLog((prev) => [
      `[${new Date().toLocaleTimeString()}] ${message}`,
      ...prev,
    ]);
  };

  const refreshState = () => {
    if (managerRef.current) {
      setLobbyState(managerRef.current.getState());
    }
  };

  // 1. Initialize Lobby
  const initLobby = () => {
    const config: CampaignConfig = {
      name: campaignName,
      description: "A test campaign",
      hostId: "host-1",
      systemVersion: "1.0.0",
      persistenceMode: "CAMPAIGN_BOUND",
      maxPlayers: 4,
      aiStrictness: "FLEXIBLE",
      combatDifficulty: "BALANCED",
      campaignType: "STORY",
      theme: "High Fantasy",
    };

    const hostUser = { id: "host-1", username: hostName };
    managerRef.current = LobbyManager.create("camp-123", hostUser, config);

    addLog(`✅ Lobby Initialized for '${campaignName}'`);
    refreshState();
    setGameResult(null);
  };

  // 2. Add Guest
  const addGuest = () => {
    if (!managerRef.current) return;
    const guestId = `guest-${Math.floor(Math.random() * 1000)}`;
    try {
      managerRef.current.join({
        id: guestId,
        username: `Guest ${guestId.split("-")[1]}`,
      });
      addLog(`✅ Added ${guestId}`);
      refreshState();
    } catch (e: any) {
      addLog(`❌ Join Failed: ${e.message}`);
    }
  };

  // 3. Set Draft Character
  const setDraft = (userId: string, type: "warrior" | "mage") => {
    if (!managerRef.current) return;

    const drafts: Record<string, CharacterOptions> = {
      warrior: {
        name: "Valen",
        race: "Human",
        class: "Fighter",
        stats: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10 },
      },
      mage: {
        name: "Elara",
        race: "Elf",
        class: "Wizard",
        stats: { str: 8, dex: 14, con: 12, int: 16, wis: 12, cha: 10 },
      },
    };

    try {
      managerRef.current.updateDraft(userId, drafts[type]);
      addLog(`✏️ Draft updated for ${userId} (${type})`);
      refreshState();
    } catch (e: any) {
      addLog(`❌ Draft Update Failed: ${e.message}`);
    }
  };

  // 4. Toggle Ready
  const toggleReady = (userId: string, isReady: boolean) => {
    if (!managerRef.current) return;
    try {
      managerRef.current.setReady(userId, isReady);
      addLog(`⏱️ ${userId} is ${isReady ? "READY" : "NOT READY"}`);
      refreshState();
    } catch (e: any) {
      addLog(`❌ Ready Toggle Failed: ${e.message}`);
    }
  };

  // 5. Start Game (Compile)
  const startGame = () => {
    if (!managerRef.current) return;
    try {
      const stateMachine = managerRef.current.startGame("session-1");
      const gameState = stateMachine.getState();
      setGameResult(gameState);
      addLog(
        `🚀 GAME STARTED! Generated ${
          Object.keys(gameState.entities).length
        } entities.`
      );
      refreshState();
    } catch (e: any) {
      addLog(`❌ Start Failed: ${e.message}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6 font-sans">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT COLUMN: Controls */}
        <div className="space-y-6">
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader>
              <CardTitle className="text-xl text-indigo-400">
                1. Lobby Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Host Username</Label>
                  <Input
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    className="bg-slate-950 border-slate-700"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Campaign Name</Label>
                  <Input
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    className="bg-slate-950 border-slate-700"
                  />
                </div>
              </div>
              <Button
                onClick={initLobby}
                className="w-full bg-indigo-600 hover:bg-indigo-700"
              >
                Initialize Lobby
              </Button>
            </CardContent>
          </Card>

          {lobbyState && (
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader>
                <CardTitle className="text-xl text-emerald-400">
                  2. Player Management
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button
                  onClick={addGuest}
                  variant="outline"
                  className="w-full border-dashed border-slate-600 text-slate-400 hover:text-white"
                >
                  + Add Guest Player
                </Button>

                <div className="space-y-3 mt-4">
                  {lobbyState.players.map((p: any) => (
                    <div
                      key={p.userId}
                      className="p-3 bg-slate-950 rounded border border-slate-800 flex flex-col gap-2"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-bold flex items-center gap-2">
                          {p.isHost ? "👑" : "👤"} {p.username}
                        </span>
                        <span
                          className={`text-xs px-2 py-1 rounded ${
                            p.isReady
                              ? "bg-emerald-900 text-emerald-200"
                              : "bg-yellow-900 text-yellow-200"
                          }`}
                        >
                          {p.isReady ? "READY" : "WAITING"}
                        </span>
                      </div>

                      {/* Character Controls */}
                      <div className="flex gap-2 text-xs">
                        <Button
                          size="sm"
                          variant={
                            p.draftCharacter?.class === "Fighter"
                              ? "default"
                              : "secondary"
                          }
                          onClick={() => setDraft(p.userId, "warrior")}
                          className="h-7"
                        >
                          Set Warrior
                        </Button>
                        <Button
                          size="sm"
                          variant={
                            p.draftCharacter?.class === "Wizard"
                              ? "default"
                              : "secondary"
                          }
                          onClick={() => setDraft(p.userId, "mage")}
                          className="h-7"
                        >
                          Set Mage
                        </Button>
                        <Button
                          size="sm"
                          variant={p.isReady ? "destructive" : "outline"}
                          onClick={() => toggleReady(p.userId, !p.isReady)}
                          className="h-7 ml-auto"
                        >
                          {p.isReady ? "Unready" : "Mark Ready"}
                        </Button>
                      </div>

                      {p.draftCharacter && (
                        <div className="text-[10px] text-slate-500 mt-1">
                          Draft: {p.draftCharacter.name} (Lvl 1{" "}
                          {p.draftCharacter.race} {p.draftCharacter.class})
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="pt-4 border-t border-slate-800">
                  <Button
                    onClick={startGame}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 font-bold"
                    disabled={lobbyState.status !== "OPEN"}
                  >
                    🚀 LAUNCH CAMPAIGN
                  </Button>
                  {lobbyState.status !== "OPEN" && (
                    <p className="text-center text-xs text-slate-500 mt-2">
                      Campaign has started!
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* RIGHT COLUMN: Outputs */}
        <div className="space-y-6 h-full flex flex-col">
          <Card className="bg-slate-900 border-slate-800 flex-1 min-h-[300px]">
            <CardHeader>
              <CardTitle className="text-sm text-slate-400">
                Activity Log
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="font-mono text-xs space-y-1 text-slate-300">
                {log.map((l, i) => (
                  <div key={i}>{l}</div>
                ))}
              </div>
            </CardContent>
          </Card>

          {gameResult && (
            <Card className="bg-slate-900 border-slate-800 flex-1">
              <CardHeader>
                <CardTitle className="text-sm text-amber-400">
                  Generated GameState Header
                </CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="text-[10px] bg-black p-4 rounded overflow-auto max-h-[400px] text-green-400 font-mono">
                  {JSON.stringify(
                    {
                      campaignId: gameResult.campaignId,
                      phase: gameResult.phase,
                      entityCount: Object.keys(gameResult.entities).length,
                      entities: gameResult.entities, // Show the entities!
                      seed: gameResult.campaignSeed,
                    },
                    null,
                    2
                  )}
                </pre>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
