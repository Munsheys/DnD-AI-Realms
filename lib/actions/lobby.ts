"use server";

import { LobbyManager } from "@/lib/game/lobbyManager";
import LobbyStore from "@/lib/game/lobbyStore";
import * as GameDB from "@/lib/db/games";
import * as CampaignDB from "@/lib/db/campaigns";
import { CampaignConfig, LobbyState } from "@/lib/types/lobby";
import { CharacterOptions } from "@/lib/game/characterCreation";
import { redirect } from "next/navigation";

// --- ACTIONS ---
// Lobbies are stored in server RAM (ephemeral)
// Campaigns are persisted to Firestore when the game starts

export async function createLobbyAction(
  hostName: string,
  campaignName: string,
  password?: string
) {
  const lobbyId = "camp-" + Math.random().toString(36).substr(2, 6);

  const config: CampaignConfig = {
    name: campaignName,
    description: "Welcome to a new adventure.",
    hostId: "host-1", // Mock ID
    systemVersion: "1.0.0",
    joinPassword: password,
    persistenceMode: "CAMPAIGN_BOUND",
    maxPlayers: 4,
    aiStrictness: "FLEXIBLE",
    combatDifficulty: "BALANCED",
    campaignType: "STORY",
    theme: "High Fantasy",
  };

  const hostUser = { id: "host-1", username: hostName };
  const manager = LobbyManager.create(lobbyId, hostUser, config);

  // Store in server RAM (ephemeral)
  LobbyStore.set(lobbyId, manager);

  redirect(`/campaign/${lobbyId}/lobby`);
}

export async function getLobbyStateAction(
  lobbyId: string
): Promise<LobbyState | null> {
  const manager = LobbyStore.get(lobbyId);
  return manager ? manager.getState() : null;
}

export async function updateLobbyConfigAction(
  lobbyId: string,
  config: CampaignConfig
) {
  const manager = LobbyStore.get(lobbyId);
  if (!manager) throw new Error("Lobby not found");
  manager.updateConfig(config);
}

export async function joinLobbyAction(lobbyId: string, username: string) {
  const manager = LobbyStore.get(lobbyId);
  if (!manager) throw new Error("Lobby not found");

  const guestId = "user-" + Math.random().toString(36).substr(2, 5);
  manager.join({ id: guestId, username });

  return guestId;
}

export async function updateDraftAction(
  lobbyId: string,
  userId: string,
  draft: CharacterOptions
) {
  const manager = LobbyStore.get(lobbyId);
  if (!manager) throw new Error("Lobby not found");
  manager.updateDraft(userId, draft);
}

export async function toggleReadyAction(
  lobbyId: string,
  userId: string,
  isReady: boolean
) {
  const manager = LobbyStore.get(lobbyId);
  if (!manager) throw new Error("Lobby not found");
  manager.setReady(userId, isReady);
}

export async function startGameAction(lobbyId: string) {
  const manager = LobbyStore.get(lobbyId);
  if (!manager) throw new Error("Lobby not found");

  const machine = manager.startGame("session-" + lobbyId);
  const lobbyState = manager.getState();

  // Map CombatDifficulty to Campaign difficulty
  const difficultyMap: Record<string, "Story" | "Balanced" | "Hardcore"> = {
    STORY: "Story",
    BALANCED: "Balanced",
    DEADLY: "Hardcore",
  };

  // 1. Persist Campaign metadata to Firestore
  await CampaignDB.createCampaign(
    {
      name: lobbyState.config.name,
      description: lobbyState.config.description,
      theme: lobbyState.config.theme,
      difficulty:
        difficultyMap[lobbyState.config.combatDifficulty] || "Balanced",
      hostId: lobbyState.config.hostId,
      campaignType: lobbyState.config.campaignType || "STORY",
    },
    lobbyId
  );

  // 2. Save the initial Game State to Firestore
  await GameDB.createGame(machine.getState());

  // 3. Remove lobby from RAM (it's now a campaign)
  LobbyStore.delete(lobbyId);

  return `/campaign/${lobbyId}/play`;
}
