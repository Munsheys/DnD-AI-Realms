"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { CampaignConfigForm } from "@/components/lobby/CampaignConfigForm";
import { CharacterDraftCard } from "@/components/lobby/CharacterDraftCard";
import {
  getLobbyStateAction,
  updateLobbyConfigAction,
  startGameAction,
  joinLobbyAction,
  toggleReadyAction,
  updateDraftAction,
} from "@/lib/actions/lobby";
import { LobbyState, CampaignConfig } from "@/lib/types/lobby";
import { Button } from "@/components/ui/button";
import { Loader2, Copy, Users } from "lucide-react";
import { CharacterOptions } from "@/lib/game/characterCreation";
import { Badge } from "@/components/ui/badge";

export default function LobbyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Unwrap params using React.use()
  const { id: lobbyId } = use(params);

  const [lobby, setLobby] = useState<LobbyState | null>(null);
  const [error, setError] = useState("");
  const [currentUserId, setCurrentUserId] = useState("host-1"); // Mock ID for now
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);

  // Poll for updates
  useEffect(() => {
    const fetchLobby = async () => {
      try {
        const state = await getLobbyStateAction(lobbyId);
        console.log("Lobby State Fetched:", state);
        if (state) setLobby(state);
        else setError("Lobby not found");
      } catch (e) {
        console.error("Fetch Error:", e);
        setError("Failed to load lobby");
      }
    };

    fetchLobby();
    const interval = setInterval(fetchLobby, 2000); // 2s polling
    return () => clearInterval(interval);
  }, [lobbyId]);

  const handleConfigUpdate = async (config: CampaignConfig) => {
    // Optimistic update
    if (lobby) setLobby({ ...lobby, config });
    await updateLobbyConfigAction(lobbyId, config);
  };

  const router = useRouter();

  const handleStartGame = async () => {
    const url = await startGameAction(lobbyId);
    router.push(url);
  };

  // Mock character set for demo
  const setQuickDraft = async (type: "Warrior" | "Wizard" | "Rogue") => {
    let draft: CharacterOptions;
    if (type === "Warrior") {
      draft = {
        name: "Valen",
        race: "Human",
        class: "Fighter",
        background: "soldier",
        skills: ["athletics", "intimidation"],
        stats: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10 },
      };
    } else if (type === "Wizard") {
      draft = {
        name: "Elara",
        race: "Elf",
        class: "Wizard",
        background: "sage",
        skills: ["arcana", "history"],
        stats: { str: 8, dex: 14, con: 12, int: 16, wis: 12, cha: 10 },
      };
    } else {
      draft = {
        name: "Garrett",
        race: "Halfling",
        class: "Rogue",
        background: "urchin",
        skills: ["stealth", "sleight of hand"],
        stats: { str: 10, dex: 16, con: 12, int: 12, wis: 10, cha: 14 },
      };
    }

    // Optimistic Update
    if (lobby) {
      setLobby({
        ...lobby,
        players: lobby.players.map((p) =>
          p.userId === currentUserId ? { ...p, draftCharacter: draft } : p
        ),
      });
    }

    await updateDraftAction(lobbyId, currentUserId, draft);
  };

  if (error)
    return <div className="text-red-500 p-10 text-center">{error}</div>;
  if (!lobby)
    return (
      <div className="text-white p-10 flex justify-center">
        <Loader2 className="animate-spin" />
      </div>
    );

  const isHost = lobby.players.find((p) => p.userId === currentUserId)?.isHost;
  const me = lobby.players.find((p) => p.userId === currentUserId);
  const canStart =
    lobby.players.length > 0 && lobby.players.every((p) => p.isReady);

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-slate-800">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
              {lobby.config.name}
            </h1>
            <p className="text-slate-400 text-sm mt-1 flex items-center gap-2">
              Lobby ID:{" "}
              <code className="bg-slate-900 px-2 py-0.5 rounded text-indigo-300">
                {lobbyId}
              </code>
              <Button
                size="icon"
                variant="ghost"
                className="h-6 w-6 text-slate-500 hover:text-white"
                title="Copy Invite Link"
              >
                <Copy className="h-3 w-3" />
              </Button>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-sm font-bold text-slate-200">
                Host: {lobby.players.find((p) => p.isHost)?.username}
              </div>
              <div className="text-xs text-slate-500">
                {lobby.players.length} / {lobby.config.maxPlayers} Players
              </div>
            </div>
            <div className="h-10 w-10 bg-indigo-600 rounded-full flex items-center justify-center font-bold">
              {lobby.players.find((p) => p.isHost)?.username[0]}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* LEFT: Staging Area */}
          <div className="lg:col-span-1 space-y-6">
            {/* My Status */}
            <div className="bg-slate-900/50 p-6 rounded-xl border border-indigo-500/30">
              <div className="flex flex-col gap-4 mb-4">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Users className="text-indigo-400" />
                  Staging Area
                </h2>
                {me && (
                  <div className="flex flex-col gap-3">
                    {!me.isReady && (
                      <div className="grid grid-cols-3 gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setQuickDraft("Warrior")}
                          className="text-[10px] px-1"
                        >
                          Warrior
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setQuickDraft("Wizard")}
                          className="text-[10px] px-1"
                        >
                          Wizard
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setQuickDraft("Rogue")}
                          className="text-[10px] px-1"
                        >
                          Rogue
                        </Button>
                      </div>
                    )}
                    <Button
                      onClick={async () => {
                        const newReady = !me.isReady;
                        // Optimistic Update
                        if (lobby) {
                          setLobby({
                            ...lobby,
                            players: lobby.players.map((p) =>
                              p.userId === currentUserId
                                ? { ...p, isReady: newReady }
                                : p
                            ),
                          });
                        }
                        await toggleReadyAction(
                          lobbyId,
                          currentUserId,
                          newReady
                        );
                      }}
                      className={
                        me.isReady
                          ? "w-full bg-red-900/50 hover:bg-red-900 text-red-200"
                          : "w-full bg-emerald-600 hover:bg-emerald-700"
                      }
                      disabled={!me.draftCharacter}
                    >
                      {me.isReady ? "Cancel Ready" : "Mark Ready"}
                    </Button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4">
                {lobby.players.map((player) => (
                  <CharacterDraftCard
                    key={player.userId}
                    username={player.username}
                    draft={player.draftCharacter}
                    isReady={player.isReady}
                    isMine={player.userId === currentUserId}
                    onEdit={() => {}}
                  />
                ))}

                {/* Empty Slots */}
                {Array.from({
                  length: lobby.config.maxPlayers - lobby.players.length,
                }).map((_, i) => (
                  <div
                    key={i}
                    className="h-24 border-2 border-dashed border-slate-800 rounded-lg flex items-center justify-center text-slate-600 text-xs text-center p-4"
                  >
                    Waiting for player...
                  </div>
                ))}
              </div>
            </div>

            {/* Launch Action */}
            <div className="pt-6 border-t border-slate-800">
              {isHost ? (
                <div className="space-y-4">
                  {!canStart && (
                    <p className="text-slate-500 text-xs text-center">
                      All players must be ready to start.
                    </p>
                  )}
                  <Button
                    size="lg"
                    className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold shadow-lg shadow-emerald-500/20"
                    disabled={!canStart}
                    onClick={handleStartGame}
                  >
                    🚀 Launch Campaign
                  </Button>
                </div>
              ) : (
                <div className="text-slate-500 italic text-sm text-center">
                  Waiting for host to start...
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Configuration (Host Only) or Info (Guest) */}
          <div className="lg:col-span-2 space-y-6">
            {isHost ? (
              <CampaignConfigForm
                defaultConfig={lobby.config}
                onSubmit={handleConfigUpdate}
              />
            ) : (
              <div className="bg-slate-900 p-6 rounded-lg border border-slate-800 space-y-4">
                <h3 className="text-xl font-bold text-indigo-400">
                  Campaign Details
                </h3>
                <div className="space-y-2 text-sm text-slate-300">
                  <p>
                    <span className="text-slate-500">Theme:</span>{" "}
                    {lobby.config.theme}
                  </p>
                  <p>
                    <span className="text-slate-500">Difficulty:</span>{" "}
                    {lobby.config.combatDifficulty}
                  </p>
                  <p>
                    <span className="text-slate-500">AI Rules:</span>{" "}
                    {lobby.config.aiStrictness}
                  </p>
                  <p className="italic text-slate-500 mt-4 border-t border-slate-800 pt-2">
                    "{lobby.config.description || "No description provided."}"
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
