import { WorldEntity } from "@/lib/types/entity";

export type Phase =
  | "INIT"
  | "NARRATION"
  | "INTENT_EVALUATION" // NEW: Formal intent classification before resolution
  | "PLAYER_INPUT"
  | "RESOLUTION"
  | "STATE_UPDATE"
  | "CHECK_END"
  | "END_SESSION"
  | "PAUSED"
  | "PENDING_APPROVAL"
  | "TRADING" // NEW: Lock input for negotiation
  | "GROUP_SYNC"; // NEW: Wait for unanimous group action confirmation

export type PhaseType = "SIMULTANEOUS" | "PRIORITY";

export interface Memory {
  id: string;
  name: string;
  description: string;
  scope: "player" | "scene" | "global";
  targetId: string; // playerId | locationId | "global"
  source: "engine" | "player" | "ai";
  canon: "hard" | "soft";
  confidence: "high" | "medium" | "low";
  active: boolean;
  weight: number; // NEW: For rumor decay and persistence
  timestamp: number;
}

export interface NarrativeAnchor {
  id: string;
  name: string;
  description: string;
}

export interface Campaign {
  id: string;
  hostId: string;
  name: string;
  description?: string;
  campaignType: "STORY" | "DUNGEON_RUN"; // NEW: Explicit campaign type
  theme: "High Fantasy" | "Dark Fantasy" | "Sci-Fi" | "Cyberpunk" | "Horror";
  difficulty: "Story" | "Balanced" | "Hardcore";
  status: "LOBBY" | "ACTIVE" | "PAUSED" | "COMPLETED";
  createdAt: number;
}

// Item system with explicit capabilities and usage tracking
export interface Item {
  id: string;
  name: string;
  type: "weapon" | "armor" | "consumable" | "tool" | "quest";
  equipped: boolean;
  charges?: number; // For consumables
  maxCharges?: number;
  properties?: {
    damage?: string; // "1d6"
    armorClass?: number;
    effect?: string; // "Heals 2d4+2 HP"
  };
}

export interface Character {
  id: string;
  userId: string;
  name: string;
  race: string;
  class: string;
  stats: {
    str: number;
    dex: number;
    con: number;
    int: number;
    wis: number;
    cha: number;
  };
  inventory: Item[]; // DEPRECATED: Will migrate to inventoryIds
  inventoryIds?: string[]; // NEW: Entity IDs for inventory items
  equippedIds?: string[]; // NEW: Entity IDs for equipped items
  knownSpellIds?: string[]; // NEW: Entity IDs for known spells
  learnedActionIds?: string[]; // NEW: For discovered maneuvers/techniques
  hp: number;
  maxHp: number;
  conditions: string[]; // e.g., "poisoned", "blessed"
  alignment: {
      morality: number; // -100 (Evil) to 100 (Good)
      order: number;    // -100 (Chaotic) to 100 (Lawful)
  };
  relationship?: "friendly" | "neutral" | "enemy"; // Principally for NPCs
  spellSlots?: Record<number, { current: number; max: number }>;
  gold: number;
}

export interface PlayerState {
  userId: string;
  characterId: string;
  isReady: boolean;
  isConnected: boolean;
  hasSubmittedAction: boolean;
  currentAction?: string;
}

// Campaign Seed: Persistent world state to prevent narrative drift
export interface CampaignSeed {
  theme: string; // "Dark Fantasy", "High Adventure", etc.
  worldTension: number; // 0-100: escalating danger
  majorNPCs: Array<{
    name: string;
    relationship: "ally" | "enemy" | "neutral";
    lastInteraction?: string;
  }>;
  questFlags: Record<string, boolean>; // "rescued_merchant", "defeated_dragon"
  worldEvents: string[]; // ["Village burned", "King assassinated"]
  pvpEnabled: boolean; // NEW: Global PvP toggle
}

export interface GroupActionRequest {
    id: string;
    proposingPlayerId: string;
    targetPlayerIds: string[]; // Who needs to confirm
    acceptedPlayerIds: string[];
    actionText: string;
    expiresAt: number;
}

export interface GameState {
  campaignId: string;
  sessionId: string;
  phase: Phase;
  phaseType: PhaseType;
  turnOrder: string[]; // array of characterIds
  activeCharacterId?: string; // for PRIORITY mode
  scene: {
    description: string;
    imageUrl?: string;
    location: string; // DEPRECATED: Use playerPositions for authoritative location
  };
  playerPositions: Record<string, string>; // userId -> locationId (Entity ID)
  pendingRolls: DiceRoll[];
  campaignSeed: CampaignSeed; // NEW: Persistent world state
  worldFlags: Record<string, any>; // DEPRECATED: Migrate to campaignSeed.questFlags

  // NEW: Centralized entity registry
  entities: Record<string, WorldEntity>;

  // NEW: Multi-scene combat support
  activeCombats: Record<string, CombatState>; // sceneId -> CombatState

  pendingActions: Record<string, string>; // characterId -> action text
  memories: Memory[]; // NEW: Persistent memory system
  narrativeAnchors: NarrativeAnchor[]; // NEW: Long-term narrative anchors
  turnCount: number; // NEW: Global turn counter
  timeOfDay: "Morning" | "Afternoon" | "Evening" | "Night"; // NEW: Global clock
  mode?: "PLAY" | "SANDBOX_BOOTSTRAP"; // NEW: Game mode
  isLoading?: boolean; // NEW: Flag for multiplayer load indicators
  groupAction?: GroupActionRequest; // NEW: Active group maneuver request
  sceneLocks: Record<string, { // sceneId -> Lock object
    isLocked: boolean;
    queue: Array<{ userId: string; action: string; timestamp: number }>;
  }>;
}

export interface CombatState {
  isActive: boolean;
  round: number;
  enemyIds: string[];
  playerIds: string[]; // players in this combat (for queue processor and NPC executor)
  turnOrder: string[]; // local turn order for this scene
  activeCharacterId?: string; // whose turn it is in THIS scene
  turnCount: number;
}

export interface Enemy {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  ac: number;
  stats: {
    str: number;
    dex: number;
    con: number;
    int: number;
    wis: number;
    cha: number;
  };
}

export interface DiceRoll {
  characterId: string;
  type: "d20" | "d12" | "d10" | "d8" | "d6" | "d4";
  reason: string; // "Attack roll", "Stealth check", etc.
  modifier: number;
  difficultyClass: number;
  result?: number;
  naturalResult?: number; // Raw die roll for Crits
  success?: boolean;
}

export interface GameMessage {
  id: string;
  role: "system" | "user" | "assistant" | "narrator";
  content: string;
  timestamp: number;
  characterId?: string; // Who said/did this
  meta?: {
    phase?: Phase;
    roll?: DiceRoll;
    stateChange?: any;
  };
}

export interface NarrativeResponse {
  sceneText: string;
  phaseType: PhaseType;
  requiresRoll: boolean;
  rollType?: DiceRoll["type"];
  difficultyClass?: number;
}

export interface ActionChoice {
  id: string;
  text: string;
  characterId: string;
}

export interface ActionIntent {
  characterId: string;
  intent: "combat" | "social" | "exploration" | "magic" | "stealth" | "movement" | "trade" | "flee" | "PROPOSE_ENTITY" | "PROPOSE_SPELL";
  evaluation?: "AUTO_ALLOW" | "REQUIRES_ROLL" | "DENY" | "PROPOSE_ENTITY" | "PROPOSE_SPELL" | "PROPOSE_ACTION" | "TRADE_REQUESTED";
  reason?: string;
  actionText: string;
  targetEntityId?: string;
  suggestedEntity?: any; // For PROPOSE_ENTITY
  suggestedSpell?: any;  // For PROPOSE_SPELL
  isFlavor?: boolean; // TRUE for purely narrative actions
  isUncertain?: boolean; // NEW: If true, UI shows approval popup
  meta?: Record<string, any>;
  metadata?: { // For TRADE intents
    tradeType?: "buy" | "sell";
    itemName?: string;
  };
}
