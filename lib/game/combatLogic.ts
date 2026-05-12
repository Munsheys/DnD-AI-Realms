import { GameState, Character, Enemy, ActionIntent } from "@/lib/types/game";
import { calculateInitiative } from "./diceEngine";
import { WorldEntity, LocationData, EnemyData, isLocationEntity, isPlayerEntity, isEnemyEntity, isNPCEntity } from "@/lib/types/entity";
import { processEffects } from "./effectSystem";

/**
 * Combat Probability System
 * 
 * Formula:
 * - dangerLevel = 0.7 → range(1-7) vs range(1-3)
 * - Roll both dice, if danger roll > safety roll → combat
 * - If equal → no combat
 * 
 * Thresholds (automatic combat on scene entry):
 * - Easy mode: dangerLevel >= 0.95
 * - Normal mode: dangerLevel >= 0.9
 * - Hard mode: dangerLevel >= 0.8
 */

export interface CombatCheckResult {
  combatTriggered: boolean;
  dangerRoll?: number;
  safetyRoll?: number;
  currentDangerLevel: number;
  reason: string;
}

/**
 * Dual-dice combat probability check
 * Based on scene dangerLevel (0.0 - 1.0)
 */
export function checkCombatProbability(dangerLevel: number): CombatCheckResult {
  // Clamp danger level
  const clampedDanger = Math.max(0, Math.min(1, dangerLevel));
  
  // Calculate dice ranges
  const dangerRange = Math.max(1, Math.floor(clampedDanger * 10)); // 0.7 → 7
  const safetyRange = Math.max(1, Math.floor((1 - clampedDanger) * 10)); // 0.3 → 3
  
  // Roll both dice
  const dangerRoll = Math.floor(Math.random() * dangerRange) + 1;
  const safetyRoll = Math.floor(Math.random() * safetyRange) + 1;
  
  const combatTriggered = dangerRoll > safetyRoll;
  
  return {
    combatTriggered,
    dangerRoll,
    safetyRoll,
    currentDangerLevel: clampedDanger,
    reason: combatTriggered
      ? `Danger roll (${dangerRoll}) > Safety roll (${safetyRoll})`
      : dangerRoll === safetyRoll
      ? `Tied rolls (${dangerRoll} = ${safetyRoll}) - No combat`
      : `Safety roll (${safetyRoll}) > Danger roll (${dangerRoll})`,
  };
}

/**
 * Check if scene danger exceeds threshold for automatic combat
 * Thresholds based on campaign difficulty
 */
export function shouldAutoTriggerCombat(
  dangerLevel: number,
  difficulty: "Story" | "Balanced" | "Hardcore"
): boolean {
  const thresholds = {
    Story: 0.95,
    Balanced: 0.9,
    Hardcore: 0.8,
  };
  
  return dangerLevel >= thresholds[difficulty];
}

/**
 * Assess risk factor of a player action
 * Returns a value to add to current dangerLevel (0.0 - 0.3)
 */
export function assessActionRisk(actionText: string, intent?: ActionIntent): number {
  const lower = actionText.toLowerCase();
  
  // 4.6+ Intent-Based Risk (Highest Priority)
  if (intent) {
    if (intent.intent === "combat") return 0.25;
    if (intent.intent === "magic") return 0.15;
    if (intent.intent === "stealth") return 0.05;
    if (intent.intent === "exploration") return 0.05;
  }

  // Keyword Fallback (Old logic)
  // High risk actions (+0.2 - 0.3)
  if (
    lower.includes("attack") ||
    lower.includes("charge") ||
    lower.includes("break down") ||
    lower.includes("smash") ||
    lower.includes("destroy") ||
    lower.includes("kill") ||
    lower.includes("fight")
  ) {
    return 0.25;
  }
  
  // Medium risk actions (+0.1 - 0.15)
  if (
    lower.includes("investigate") ||
    lower.includes("search") ||
    lower.includes("open") ||
    lower.includes("touch") ||
    lower.includes("take") ||
    lower.includes("steal") ||
    lower.includes("grab")
  ) {
    return 0.1;
  }
  
  // Low risk actions (+0.05)
  if (
    lower.includes("sneak") ||
    lower.includes("hide") ||
    lower.includes("whisper") ||
    lower.includes("carefully") ||
    lower.includes("quietly")
  ) {
    return 0.05;
  }
  
  // Safe actions (0)
  if (
    lower.includes("wait") ||
    lower.includes("observe") ||
    lower.includes("listen") ||
    lower.includes("rest") ||
    lower.includes("sleep")
  ) {
    return 0;
  }
  
  // Default: slight risk
  return 0.05;
}

/**
 * Helper to extract initiative-relevant stats from different entity types
 */
function getInitiativeStats(entity: WorldEntity): { id: string; stats: { dex: number } } {
  if (isPlayerEntity(entity)) {
    return { id: entity.id, stats: { dex: entity.data.stats.dex } };
  } else if (isEnemyEntity(entity)) {
    return { id: entity.id, stats: { dex: entity.data.stats.dex } };
  } else if (isNPCEntity(entity)) {
    return { id: entity.id, stats: { dex: entity.data.stats.dex } };
  }
  return { id: entity.id, stats: { dex: 10 } };
}

/**
 * Starts a combat encounter for a specific scene
 */
export function startCombat(
  state: GameState,
  sceneId: string,
  playerEntityIds: string[],
  enemyEntityIds: string[]
): GameState {
  // 1. Fetch entities from registry
  // NEW: Filter out hidden players (they don't join unless detected)
  const combatants = [
    ...playerEntityIds.map(id => state.entities[id]).filter(e => {
        if (!e) return false;
        if (isPlayerEntity(e) && (e.data as any).isHidden) return false;
        return true;
    }),
    ...enemyEntityIds.map(id => state.entities[id])
  ].filter(Boolean);

  // 2. Roll Initiative using engine logic
  const initiativeCombatants = combatants.map(e => getInitiativeStats(e));
  const turnOrder = calculateInitiative(initiativeCombatants);

  // 3. Update the specific scene combat
  return {
    ...state,
    activeCombats: {
      ...state.activeCombats,
      [sceneId]: {
        isActive: true,
        round: 1,
        enemyIds: enemyEntityIds,
        playerIds: playerEntityIds,
        turnOrder,
        activeCharacterId: turnOrder[0],
        turnCount: 1,
      }
    }
  };
}

/**
 * Advances to the next turn in combat for a specific scene
 */
export function nextCombatTurn(state: GameState, sceneId: string): GameState {
  const combat = state.activeCombats[sceneId];
  if (!combat || !combat.isActive || combat.turnOrder.length === 0) return state;

  const currentIndex = combat.turnOrder.indexOf(combat.activeCharacterId || "");
  const nextIndex = (currentIndex + 1) % combat.turnOrder.length;
  const nextId = combat.turnOrder[nextIndex];

  // Check round increment (wrapped back to start)
  const nextRound =
    nextIndex === 0 ? combat.round + 1 : combat.round;

  // Process Effects (Ticks/Expirations) at start of turn/round? 
  // D&D usually does it at start of character turn or end of turn.
  // Simplified: Process all scene effects when round increments OR on every turn?
  // Let's do it on every turn to catch "Start of Turn" effects for the UPCOMING character.
  // Actually, EffectSystem iterates all effects. Ideally we only trigger those belonging to nextId?
  // For MVP: Process ALL effects in the scene once per turn.
  // Be careful not to double-tick if we have multiple people.
  // Correct logic: Effects have their own initiative/timing usually.
  // Simplified for MVP: Process effects when Round increments.
  
  let newState = { ...state };
  if (nextRound > combat.round) {
      const effectRes = processEffects(newState, sceneId);
      newState = effectRes.newState;
      if (effectRes.messages.length > 0) {
          console.log(`[ENGINE] Effects processed in ${sceneId}:`, effectRes.messages);
      }
  }

  return {
    ...newState,
    activeCombats: {
      ...newState.activeCombats,
      [sceneId]: {
        ...combat,
        activeCharacterId: nextId,
        round: nextRound,
      }
    }
  };
}

/**
 * Resolves combat in a specific scene and resets danger
 */
export function resolveCombat(state: GameState, sceneId: string): GameState {
  const combat = state.activeCombats[sceneId];
  const scene = state.entities[sceneId];
  if (!combat || !scene || !isLocationEntity(scene)) return state;

  const newState = {
    ...state,
    activeCombats: {
      ...state.activeCombats,
      [sceneId]: {
        ...combat,
        isActive: false,
      }
    },
    entities: {
      ...state.entities,
      [sceneId]: {
        ...scene,
        data: {
          ...scene.data,
          dangerLevel: scene.data.startingDangerLevel
        }
      }
    }
  };
  
  console.log(`[ENGINE] Combat Resolved in ${scene.name}. Danger reset to ${scene.data.startingDangerLevel.toFixed(2)}.`);

  return newState;
}

/**
 * Allows a player to join an existing combat encounter.
 * Side: 'party' (join allies) or 'enemy' (betray allies)
 */
export function joinCombat(
    state: GameState,
    sceneId: string,
    playerId: string,
    side: 'party' | 'enemy'
): GameState {
    const combat = state.activeCombats[sceneId];
    if (!combat || !combat.isActive) return state;
    
    // Check if already in combat
    if (combat.turnOrder.includes(playerId)) return state;

    console.log(`[ENGINE] Player ${playerId} is JOINING combat on side: ${side}`);

    // Update Turn Order
    const p = state.entities[playerId];
    const dex = p && (isPlayerEntity(p) || isEnemyEntity(p) || isNPCEntity(p)) ? p.data.stats.dex : 10;
    
    // Simple initiative insert: at the end of the round for now, or roll
    const newTurnOrder = [...combat.turnOrder, playerId];

    // If joining enemy side, add to enemyIds list
    const newEnemyIds = side === 'enemy' ? [...combat.enemyIds, playerId] : combat.enemyIds;
    
    // Update State
    let newState = {
        ...state,
        activeCombats: {
            ...state.activeCombats,
            [sceneId]: {
                ...combat,
                turnOrder: newTurnOrder,
                enemyIds: newEnemyIds
            }
        }
    };

    // If part of enemy side, ensure we record the betrayal as a world event
    if (side === 'enemy') {
        const charName = state.entities[playerId]?.name || "Someone";
        const { recordWorldEvent } = require("./entityHelpers");
        newState = recordWorldEvent(newState, `BETRAYAL: ${charName} turned against their allies in ${state.entities[sceneId]?.name || "the area"}!`);
    }

    return newState;
}
