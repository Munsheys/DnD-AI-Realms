/**
 * Action Resolution System
 * Handles player actions, weapon attacks, and weapon action cooldowns
 */

import { GameState } from '@/lib/types/game';
import { PlayerData, WorldEntity, isPlayerEntity, isWeaponEntity } from '@/lib/types/entity';
import { validateWeaponAction } from './weaponActionValidation';
import { consumeWeaponAction } from './restSystem';
import { getEntity, updateEntity } from './entityHelpers';

/**
 * Action types that can be performed
 */
export type PlayerActionType = 
  | 'basic_attack'      // Normal weapon attack
  | 'weapon_action'   // Special weapon action
  | 'spell'          // Cast a spell
  | 'item'           // Use an item
  | 'trade'          // Buy/sell with merchant
  | 'other';         // Any other action

/**
 * Result of an action attempt
 */
export interface ActionResult {
  success: boolean;
  hit?: boolean;          // For attacks, did it hit?
  damage?: number;        // Damage dealt
  effects?: string[];     // Status effects applied
  message: string;        // Description of what happened
  cooldownConsumed?: boolean; // Was a cooldown used?
}

/**
 * Detect if player is using a basic attack or a weapon action
 * Returns the action type and optionally the action ID
 */
export function detectActionType(
  playerMessage: string,
  equippedWeapon?: any
): { type: PlayerActionType; actionId?: string } {
  const lower = playerMessage.toLowerCase();
  
  // Check for spell keywords
  if (lower.includes('cast') || lower.includes('spell')) {
    return { type: 'spell' };
  }
  
  // Check for item usage
  if (lower.includes('use') || lower.includes('drink') || lower.includes('consume')) {
    return { type: 'item' };
  }
  
  // Check for weapon action keywords
  // Match weapon action names from equipped weapon
  if (equippedWeapon?.weaponActions) {
    for (const actionId of equippedWeapon.weaponActions) {
      // This would need to fetch the action name from reference DB
      // For now, detect common weapon action patterns
      if (
        lower.includes('pommel') ||
        lower.includes('cleave') ||
        lower.includes('special') ||
        lower.includes('power') ||
        lower.includes('whirlwind') ||
        lower.includes('riposte')
      ) {
        return { type: 'weapon_action', actionId };
      }
    }
  }
  
  // Check for basic attack keywords
  if (
    lower.includes('attack') ||
    lower.includes('strike') ||
    lower.includes('slash') ||
    lower.includes('stab') ||
    lower.includes('swing') ||
    lower.includes('shoot')
  ) {
    return { type: 'basic_attack' };
  }
  
  return { type: 'other' };
}

/**
 * Resolve a weapon action
 * Validates proficiency, equipment slot, cooldown
 * Consumes the action even if it misses
 */
export function resolveWeaponAction(
  state: GameState,
  playerId: string,
  weaponId: string,
  weaponType: 'simple' | 'martial',
  actionId: string,
  actionData: any, // Full action data from reference DB
  targetId?: string
): { state: GameState; result: ActionResult } {
  const player = getEntity(state, playerId);
  if (!isPlayerEntity(player)) {
    return {
      state,
      result: {
        success: false,
        message: 'Entity is not a player'
      }
    };
  }

  const playerData = player.data;
  
  // 1. Validate the action
  const validation = validateWeaponAction(
    playerData,
    weaponId,
    weaponType,
    actionId
  );
  
  if (!validation.canUse) {
    return {
      state,
      result: {
        success: false,
        message: `Cannot use weapon action: ${validation.reason}`
      }
    };
  }
  
  // 2. Perform attack roll (simplified for now)
  const attackRoll = Math.floor(Math.random() * 20) + 1;
  const hit = attackRoll >= 10; // Simplified hit check
  
  // 3. Consume the action REGARDLESS of hit/miss
  const rechargeType = actionData.rechargeType || 'short';
  const newRestState = consumeWeaponAction(
    actionId,
    playerData.restState,
    rechargeType
  );
  
  // 4. Calculate damage if hit
  let damage = 0;
  if (hit && actionData.damageInstances) {
    // Calculate damage from action's damage instances
    damage = actionData.damageInstances.reduce((total: number, di: any) => {
      // Parse dice formula (e.g., "2d8" -> 2 * (1-8))
      const diceMatch = di.formula.match(/(\d+)d(\d+)/);
      if (diceMatch) {
        const numDice = parseInt(diceMatch[1]);
        const diceSize = parseInt(diceMatch[2]);
        const roll = Array.from({ length: numDice }, () => 
          Math.floor(Math.random() * diceSize) + 1
        ).reduce((sum, r) => sum + r, 0);
        return total + roll;
      }
      return total;
    }, 0);
  }
  
  // 5. Update player state
  const updatedState = updateEntity(state, playerId, {
    data: {
      ...playerData,
      restState: newRestState
    }
  } as any);
  
  // 6. Return result
  return {
    state: updatedState,
    result: {
      success: true,
      hit,
      damage: hit ? damage : 0,
      message: hit 
        ? `${actionData.name} hits for ${damage} damage!` 
        : `${actionData.name} misses! (Action consumed)`,
      cooldownConsumed: true
    }
  };
}

/**
 * Resolve a basic weapon attack
 * Uses weapon's base damage, no cooldown
 */
export function resolveBasicAttack(
  state: GameState,
  playerId: string,
  weaponData: any,
  targetId?: string
): { state: GameState; result: ActionResult } {
  // Simple attack resolution
  const attackRoll = Math.floor(Math.random() * 20) + 1;
  const hit = attackRoll >= 10;
  
  let damage = 0;
  if (hit && weaponData.damage) {
    // Parse weapon damage (e.g., "1d8")
    const diceMatch = weaponData.damage.match(/(\d+)d(\d+)/);
    if (diceMatch) {
      const numDice = parseInt(diceMatch[1]);
      const diceSize = parseInt(diceMatch[2]);
      damage = Array.from({ length: numDice }, () => 
        Math.floor(Math.random() * diceSize) + 1
      ).reduce((sum, r) => sum + r, 0);
    }
  }
  
  return {
    state,
    result: {
      success: true,
      hit,
      damage: hit ? damage : 0,
      message: hit
        ? `Attack hits for ${damage} ${weaponData.damageType} damage!`
        : `Attack misses!`,
      cooldownConsumed: false
    }
  };
}

/**
 * Main action resolution entry point
 * Detects action type and routes to appropriate handler
 */
export function resolvePlayerAction(
  state: GameState,
  playerId: string,
  actionMessage: string,
  targetId?: string
): { state: GameState; result: ActionResult } {
  const player = getEntity(state, playerId);
  if (!isPlayerEntity(player)) {
    return {
      state,
      result: {
        success: false,
        message: 'Entity is not a player'
      }
    };
  }
  
  const playerData = player.data;
  const weaponId = playerData.equippedSlots?.mainHand;
  
  if (!weaponId) {
    return {
      state,
      result: {
        success: false,
        message: 'No weapon equipped'
      }
    };
  }
  
  // Get weapon data (would need to fetch from reference DB or entities)
  // For now, simplified
  const weaponEntity = getEntity(state, weaponId);
  if (!weaponEntity || !isWeaponEntity(weaponEntity)) {
    return {
      state,
      result: {
        success: false,
        message: 'No weapon entity found or item is not a weapon'
      }
    };
  }
  const weaponData = weaponEntity.data;
  
  // Detect action type
  const actionType = detectActionType(actionMessage, weaponData);
  
  switch (actionType.type) {
    case 'weapon_action':
      if (actionType.actionId) {
        // Would fetch action details from reference DB here
        return resolveWeaponAction(
          state,
          playerId,
          weaponId,
          (weaponData as any)?.weaponType || 'simple',
          actionType.actionId,
          {}, // Action data would be fetched here
          targetId
        );
      }
      // Fallthrough to basic attack if no action ID
      
    case 'basic_attack':
      return resolveBasicAttack(state, playerId, weaponData, targetId);
      
    default:
      return {
        state,
        result: {
          success: false,
          message: 'Action type not implemented yet'
        }
      };
  }
}
