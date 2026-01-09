import { CharacterOptions } from "@/lib/game/characterCreation";
import { GraphOptions } from "@/lib/game/graphGenerator";

export type PersistenceMode = "CAMPAIGN_BOUND" | "ALLOW_IMPORTS";
export type AIStrictness = "FLEXIBLE" | "STRICT_RAW";
export type CombatDifficulty = "STORY" | "BALANCED" | "DEADLY";
export type CampaignTheme =
  | "High Fantasy"
  | "Dark Fantasy"
  | "Sci-Fi"
  | "Cyberpunk"
  | "Horror";

/**
 * Configuration for a new campaign instance.
 * Separates "Meta" data from "Game Seed" data.
 */
export interface CampaignConfig {
  // Meta
  name: string;
  description: string;
  hostId: string;
  systemVersion: "1.0.0";
  joinPassword?: string;

  // Campaign Type
  campaignType: "STORY" | "DUNGEON_RUN"; // NEW: Story (narrative-first) vs Dungeon Run (combat-focused)

  // Rules & Settings
  persistenceMode: PersistenceMode;
  maxPlayers: number;

  // Gameplay Prompts (Mock placeholders for now)
  aiStrictness: AIStrictness;
  combatDifficulty: CombatDifficulty;

  // World Seed configuration
  theme: CampaignTheme;
  startingLocation?: string;

  // World Generation Parameters
  worldGenOptions?: Partial<GraphOptions>;
}

/**
 * Represents a player in the staging area.
 * They are not yet a WorldEntity in the game.
 */
export interface LobbyPlayer {
  userId: string;
  username: string;
  isHost: boolean;
  isReady: boolean;

  // The draft state of their character.
  // validated against schema before they can mark isReady
  draftCharacter?: CharacterOptions;

  // If importing, this tracks the original source ID for metadata
  sourceCharacterId?: string;
}

/**
 * The state of the Lobby before the game starts.
 * This is transient and exists outside the GameState Machine.
 */
export interface LobbyState {
  campaignId: string;
  joinCode: string;
  config: CampaignConfig;
  players: LobbyPlayer[];
  status: "OPEN" | "LOCKED" | "LAUNCHING";
  createdAt: number;

  // Any validation errors blocking start
  validationErrors: string[];
}
