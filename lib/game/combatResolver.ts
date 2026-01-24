
import { GameState, ActionIntent } from "@/lib/types/game";
import { 
  WorldEntity, 
  CharacterStats, 
  BaseCharacterData,
  NPCData,
  PlayerData,
  EnemyData,
  isPlayerEntity,
  isNPCEntity,
  isEnemyEntity
} from "@/lib/types/entity";
import { getEntity, updateEntity } from "./entityHelpers";
import { CombatResolutionResult, DamageResult } from "@/lib/types/combat";
import { rollDice } from "./diceEngine";

/**
 * Resolves a high-level combat action (Attack, Cast, Flee, etc.)
 */
export function resolveCombatAction(
  state: GameState,
  attackerId: string,
  targetId: string | null, // Can be null for Dash/Flee
  intent: ActionIntent
): { newState: GameState; result: CombatResolutionResult } {
  
  if (intent.intent === "combat") {
    // Determine if it's a weapon attack or spell
    // Simplified: Assume melee weapon attack for now unless specified
    return resolveAttack(state, attackerId, targetId!);
  }
  
  // Handlers for other types (Dash, Flee) can be added here
  
  return {
    newState: state,
    result: {
      success: false,
      message: "Action not yet supported.",
      actionType: "ATTACK",
      combatEnded: false
    }
  };
}

/**
 * Resolves a standard weapon attack
 */
function resolveAttack(
  state: GameState,
  attackerId: string,
  targetId: string
): { newState: GameState; result: CombatResolutionResult } {
  let newState = { ...state };
  const attacker = getEntity(newState, attackerId);
  const target = getEntity(newState, targetId);

  if (!attacker || !target) {
     return { 
         newState, 
         result: { success: false, message: "Invalid target or attacker.", actionType: "ATTACK", combatEnded: false } 
     };
  }

  const attackerData = attacker.data as BaseCharacterData;
  const targetData = target.data as BaseCharacterData | EnemyData;

  // 1. Roll to Hit
  // Simplified: Default to Strength for now
  const strMod = Math.floor((attackerData.stats.str - 10) / 2);
  const profBonus = Math.ceil(attackerData.level / 4) + 1; // Approx
  
  const d20 = rollDice(20);
  const hitRoll = d20 + strMod + profBonus;
  
  // Calculate Target AC
  const ac = (targetData as any).ac || (10 + Math.floor(((targetData as any).stats?.dex || 10 - 10) / 2));

  if (hitRoll < ac && d20 !== 20) {
      return {
          newState,
          result: {
              success: false,
              message: `Attack missed! (Rolled ${hitRoll} vs AC ${ac})`,
              actionType: "ATTACK",
              combatEnded: false
          }
      };
  }

  // 2. Roll Damage
  const isCrit = d20 === 20;
  const numDice = isCrit ? 2 : 1;
  let damageRoll = 0;
  for (let i = 0; i < numDice; i++) {
    damageRoll += rollDice(8);
  }
  damageRoll += strMod;
  
  // 3. Apply Damage
  const damageResult = applyDamage(newState, targetId, damageRoll, "slashing");
  newState = damageResult.newState;

  // 4. Check Combat Termination (Did we kill the last enemy?)
  const termination = checkCombatTermination(newState, (attacker.data as any).locationId || "global");
  
  let message = `Attack hits! (Rolled ${hitRoll}). Dealt ${damageResult.result.amount} damage.`;
  if (isCrit) message = `CRITICAL HIT! ` + message;
  if (damageResult.result.isKill) message += ` The target falls violently!`;
  else if (damageResult.result.isKnockout) message += ` The target falls unconscious!`;

  return {
      newState,
      result: {
          success: true,
          message,
          actionType: "ATTACK",
          damageResults: [damageResult.result],
          combatEnded: termination.combatEnded,
          endReason: termination.reason
      }
  };
}

/**
 * Applies damage to an entity and handles Death/KO State
 */
export function applyDamage(
  state: GameState,
  targetId: string,
  amount: number,
  type: string
): { newState: GameState; result: DamageResult } {
    let newState = { ...state };
    const target = getEntity(newState, targetId);
    if (!target) throw new Error("Target not found");

    const data = target.data as BaseCharacterData;
    const oldHp = data.hp;
    const newHp = Math.max(0, oldHp - amount);
    
    let isKill = false;
    let isKnockout = false;
    let conditions = data.conditions || [];

    // Death Logic
    if (newHp === 0 && oldHp > 0) {
        if (target.type === "enemy") {
             // Enemies usually die instantly (simplified)
             // Unless "Boss" -> maybe unconscious? For now, KILL.
             isKill = true;
             conditions = [...conditions, "dead"];
        } else {
             // Players go Unconscious / Death Saves
             isKnockout = true;
             conditions = [...conditions, "unconscious", "prone"];
        }
    }

    // Update Entity
    // Cast to any to avoid partial union mismatch with PlayerData vs NPCData
    const updatedEntity = updateEntity(newState, targetId, {
        data: {
            ...target.data, // Use full original data to preserve userId if present
            hp: newHp,
            conditions
        } as any
    });
    
    newState = updatedEntity;

    return {
        newState,
        result: {
            amount,
            type,
            isCrit: false,
            isKill,
            isKnockout,
            targetId,
            attackerId: "unknown", // Context needs to pass this if important
            message: `Took ${amount} damage.`
        }
    };
}

/**
 * Checks if combat should end (all enemies dead OR player fled)
 */
export function checkCombatTermination(
    state: GameState, 
    sceneId: string
): { combatEnded: boolean; reason?: "VICTORY" | "DEFEAT" } {
    const combat = state.activeCombats[sceneId];
    if (!combat || !combat.isActive) return { combatEnded: true }; // Already over

    const enemies = combat.enemyIds.map(id => state.entities[id]).filter(e => e && e.status !== "destroyed" && (e.data as any).hp > 0);
    const players = combat.turnOrder.map(id => state.entities[id]).filter(e => e && e.type === "player" && (e.data as any).hp > 0);

    if (enemies.length === 0) {
        return { combatEnded: true, reason: "VICTORY" };
    }
    
    if (players.length === 0) {
        // Technically TPK
        return { combatEnded: true, reason: "DEFEAT" };
    }

    return { combatEnded: false };
}
