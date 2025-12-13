export type Phase =
  | "INIT"
  | "NARRATION"
  | "PLAYER_INPUT"
  | "RESOLUTION"
  | "STATE_UPDATE"
  | "CHECK_END"
  | "END_SESSION";

export type PhaseType = "SIMULTANEOUS" | "PRIORITY";

export interface Campaign {
  id: string;
  hostId: string;
  name: string;
  description?: string;
  theme: "High Fantasy" | "Dark Fantasy" | "Sci-Fi" | "Cyberpunk" | "Horror";
  difficulty: "Story" | "Balanced" | "Hardcore";
  status: "LOBBY" | "ACTIVE" | "PAUSED" | "COMPLETED";
  createdAt: number;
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
  inventory: string[];
  hp: number;
  maxHp: number;
  conditions: string[]; // e.g., "poisoned", "blessed"
}

export interface PlayerState {
  userId: string;
  characterId: string;
  isReady: boolean;
  isConnected: boolean;
  hasSubmittedAction: boolean;
  currentAction?: string;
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
    location: string;
  };
  pendingRolls: DiceRoll[];
  worldFlags: Record<string, any>; // Quest progress, NPC states, etc.
}

export interface DiceRoll {
  characterId: string;
  type: "d20" | "d12" | "d10" | "d8" | "d6" | "d4";
  reason: string; // "Attack roll", "Stealth check", etc.
  modifier: number;
  difficultyClass: number;
  result?: number;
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
