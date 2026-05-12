import { EntitySignals, WorldEntity } from "./entity";
import { GameState, ActionIntent } from "./game";

export const SUPPORTED_SCHEMA_VERSION = 1;

export interface MemoryProposal {
  name: string;
  description: string;
  scope: "player" | "scene" | "global";
  reason: string; // AI justification for the memory
  canon?: "hard" | "soft"; // AI can suggest, but engine finalizes
}

export interface AIChatSignals extends EntitySignals {
  requestCombatCheck?: boolean;
  intent?: ActionIntent;
  createMemories?: MemoryProposal[];
  enemies?: Array<{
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
  }>;
  shiftAlignment?: Array<{
      characterId: string;
      dimension: "morality" | "order";
      delta: number;
  }>;
  shiftReputation?: Array<{
      characterId: string;
      factionName: string;
      delta: number;
  }>;
}

export interface AIChatResponse {
  narration: string;
  signals?: AIChatSignals;
}

/**
 * Validates AI signals against current engine state and schema
 */
export function validateSignals(signals: AIChatSignals, _state: GameState): { valid: boolean; errors: string[]; diff?: any } {
  const errors: string[] = [];
  const expected: any = { schemaVersion: SUPPORTED_SCHEMA_VERSION };

  // 0. Verify Schema Version
  if (signals.schemaVersion === undefined) {
    errors.push("Missing schemaVersion. AI must include version context.");
  } else if (signals.schemaVersion !== SUPPORTED_SCHEMA_VERSION) {
    errors.push(`Incompatible schemaVersion: ${signals.schemaVersion}. Engine requires version ${SUPPORTED_SCHEMA_VERSION}.`);
  }

  // 1. Validate enemies
  if (signals.enemies) {
    signals.enemies.forEach((enemy, i) => {
      if (!enemy.name) errors.push(`Enemy ${i} is missing a name.`);
      if (enemy.hp === undefined || enemy.hp <= 0) errors.push(`Enemy ${i} (${enemy.name || i}) has invalid HP: ${enemy.hp}.`);
      if (enemy.ac === undefined || enemy.ac < 0) errors.push(`Enemy ${i} (${enemy.name || i}) has invalid AC: ${enemy.ac}.`);
      if (!enemy.stats) errors.push(`Enemy ${i} (${enemy.name || i}) is missing stat block.`);
    });
  }

  // 2. Validate entity creation
  if (signals.createEntities) {
    signals.createEntities.forEach((entity, i) => {
      if (!entity.name) errors.push(`Created entity ${i} must have a name.`);
      if (!entity.type) errors.push(`Created entity ${i} (${entity.name}) must have a type.`);
    });
  }

  return { 
    valid: errors.length === 0, 
    errors,
    diff: errors.length > 0 ? { received: signals, expected } : undefined
  };
}
