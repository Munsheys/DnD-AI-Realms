/**
 * Rest System for D&D 5e Mechanics
 * Handles short rests (1+ hour) and long rests (8+ hours)
 */

import { GameState } from '@/lib/types/game';
import { PlayerData, WorldEntity, isItemEntity, isPlayerEntity } from '@/lib/types/entity';
import { InventoryItemRef, ResolvedInventoryItem } from '@/lib/db/inventory';

/**
 * Rest state tracking for a player
 */
export interface RestState {
  shortRestsAvailable: number; // Max 2, resets on long rest
  lastShortRest?: number; // Timestamp of last short rest
  lastLongRest: number; // Timestamp of last long rest
  weaponActionCooldowns: Record<string, number>; // actionId -> timestamp when available
  spellSlots: Record<number, number>; // spell level -> remaining slots
  hitDiceRemaining: number; // Hit dice available for short rest recovery
}

/**
 * Constants for rest durations (in milliseconds for game time tracking)
 */
export const REST_DURATIONS = {
  SHORT_REST: 60 * 60 * 1000, // 1 hour minimum
  LONG_REST: 8 * 60 * 60 * 1000, // 8 hours
} as const;

/**
 * Initialize rest state for a new player
 */
export function initializeRestState(level: number = 1): RestState {
  return {
    shortRestsAvailable: 2,
    lastLongRest: Date.now(),
    weaponActionCooldowns: {},
    spellSlots: {},
    hitDiceRemaining: level, // Start with hit dice equal to level
  };
}

/**
 * Check if a player can take a short rest
 */
export function canTakeShortRest(restState: RestState): boolean {
  return restState.shortRestsAvailable > 0;
}

/**
 * Check if a specific weapon action is available (not on cooldown)
 */
export function isWeaponActionAvailable(
  actionId: string,
  restState: RestState
): boolean {
  const cooldownEnd = restState.weaponActionCooldowns[actionId];
  if (!cooldownEnd) return true; // Never used, available
  return Date.now() >= cooldownEnd;
}

/**
 * Consume a weapon action use (set cooldown)
 * Called after action is used, even if it misses
 */
export function consumeWeaponAction(
  actionId: string,
  restState: RestState,
  rechargeType: 'short' | 'long' | 'unlimited'
): RestState {
  if (rechargeType === 'unlimited') {
    return restState; // No cooldown for unlimited actions
  }

  // Set cooldown to an impossibly far future time
  // Only short/long rest will clear it
  return {
    ...restState,
    weaponActionCooldowns: {
      ...restState.weaponActionCooldowns,
      [actionId]: Date.now() + 999999999999, // Far future timestamp
    },
  };
}

/**
 * Perform a short rest (1+ hour)
 * - Restore weapon actions that recharge on short rest
 * - Allow spending hit dice for HP recovery
 * - Restore some class features (not implemented yet)
 */
export function takeShortRest(
  playerData: PlayerData,
  hitDiceUsed: number = 0
): PlayerData {
  const restState = playerData.restState;

  if (!canTakeShortRest(restState)) {
    console.warn('[REST] No short rests available');
    return playerData;
  }

  // Clear weapon action cooldowns for short-rest abilities
  const clearedCooldowns: Record<string, number> = {};
  
  const conMod = Math.floor((playerData.stats.con - 10) / 2);
  const hitDieValue = playerData.hitDieType || 8;
  
  // Simulate rolling hit dice (using average + con mod for stability in simulation, or can use random)
  const averageRoll = Math.ceil((hitDieValue + 1) / 2);
  const perDieRecovery = Math.max(1, averageRoll + conMod);
  const totalRecovery = hitDiceUsed * perDieRecovery;

  const hpRecovered = Math.min(
    totalRecovery,
    playerData.maxHp - playerData.hp
  );

  return {
    ...playerData,
    hp: playerData.hp + hpRecovered,
    restState: {
      ...restState,
      shortRestsAvailable: restState.shortRestsAvailable - 1,
      lastShortRest: Date.now(),
      weaponActionCooldowns: {}, // Clear all weapon action cooldowns
      hitDiceRemaining: Math.max(0, restState.hitDiceRemaining - hitDiceUsed),
    },
  };
}

/**
 * Calculate total camping supply value from inventory
 */
export function calculateCampingSupplies(inventory: ResolvedInventoryItem[]): number {
  return inventory.reduce((total, item) => {
    if (isItemEntity(item.entity) && item.entity.type === 'item') {
      const data = item.entity.data;
      if (data.itemType === 'camping_supply' && data.supplyValue) {
        return total + (data.supplyValue * (item.ref.quantity || 1));
      }
    }
    return total;
  }, 0);
}

/**
 * Perform a long rest (8+ hours)
 * Requires camping supplies with sufficient supply value
 * Consumes items from inventory to meet the requirement
 */
export function takeLongRest(
  playerData: PlayerData,
  level: number,
  inventory: ResolvedInventoryItem[] = [],
  requiredSupply: number = 50 
): { 
  success: boolean; 
  playerData?: PlayerData; 
  newInventoryRefs?: InventoryItemRef[];
  consumedItems: { id: string; name: string; quantity: number }[];
  message: string;
} {
  // Check camping supply requirement
  const totalSupply = calculateCampingSupplies(inventory);
  
  if (totalSupply < requiredSupply) {
    return {
      success: false,
      consumedItems: [],
      message: `Not enough camping supplies! Need ${requiredSupply}, have ${totalSupply}. Gather food and materials to rest.`
    };
  }

  // Consume supplies chronologically
  let supplyProvided = 0;
  const newInventoryRefs: InventoryItemRef[] = JSON.parse(JSON.stringify(inventory.map(i => i.ref)));
  const consumedItems: { id: string; name: string; quantity: number }[] = [];

  for (const item of inventory) {
    if (isItemEntity(item.entity) && item.entity.type === 'item') {
      const entityData = item.entity.data;
      if (entityData.itemType === 'camping_supply' && entityData.supplyValue) {
        if (supplyProvided >= requiredSupply) break;

        const itemRef = newInventoryRefs.find(r => r.id === item.ref.id);
        if (!itemRef) continue;

        const valPerUnit = entityData.supplyValue;
        const quantityNeeded = Math.ceil((requiredSupply - supplyProvided) / valPerUnit);
        const quantityToConsume = Math.min(itemRef.quantity || 1, quantityNeeded);

        supplyProvided += quantityToConsume * valPerUnit;
        
        // Update inventory ref
        if (itemRef.quantity && itemRef.quantity > quantityToConsume) {
          itemRef.quantity -= quantityToConsume;
        } else {
          // Remove item entirely
          const idx = newInventoryRefs.indexOf(itemRef);
          newInventoryRefs.splice(idx, 1);
        }

        consumedItems.push({ 
          id: item.ref.id, 
          name: item.entity.name || item.ref.id, 
          quantity: quantityToConsume 
        });
      }
    }
  }

  const maxSpellSlots = calculateMaxSpellSlots(level, playerData.class);
  const totalHitDice = level;
  const hitDiceRestored = Math.max(1, Math.floor(totalHitDice / 2));

  const updatedPlayer = {
    ...playerData,
    hp: playerData.maxHp,
    conditions: (playerData.conditions || []).filter(c => 
        // Conditions that persistence through rest (e.g. 'dead', 'cursed' - if we add those)
        ['dead', 'cursed'].includes(c)
    ),
    restState: {
      shortRestsAvailable: 2,
      lastLongRest: Date.now(),
      weaponActionCooldowns: {},
      spellSlots: maxSpellSlots,
      hitDiceRemaining: Math.min(
        totalHitDice,
        playerData.restState.hitDiceRemaining + hitDiceRestored
      ),
    },
  };

  const consumptionMsg = consumedItems.map(i => `${i.quantity}x ${i.name}`).join(", ");

  return {
    success: true,
    playerData: updatedPlayer,
    newInventoryRefs,
    consumedItems,
    message: `Long rest complete! Consumed: ${consumptionMsg}. HP and abilities restored.`
  };
}

/**
 * Calculate max spell slots for a given level and class
 * Based on D&D 5e spell slot progression
 */
function calculateMaxSpellSlots(
  level: number,
  className?: string
): Record<number, number> {
  // Simplified spell slot table for full casters
  // In a real implementation, this would vary by class
  const fullCasterSlots: Record<number, Record<number, number>> = {
    1: { 1: 2 },
    2: { 1: 3 },
    3: { 1: 4, 2: 2 },
    4: { 1: 4, 2: 3 },
    5: { 1: 4, 2: 3, 3: 2 },
    6: { 1: 4, 2: 3, 3: 3 },
    7: { 1: 4, 2: 3, 3: 3, 4: 1 },
    8: { 1: 4, 2: 3, 3: 3, 4: 2 },
    9: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 1 },
    10: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2 },
  };

  return fullCasterSlots[Math.min(level, 10)] || { 1: 2 };
}

/**
 * Get remaining spell slots for a given level
 */
export function getAvailableSpellSlots(
  restState: RestState,
  spellLevel: number
): number {
  return restState.spellSlots[spellLevel] || 0;
}

/**
 * Consume a spell slot
 */
export function consumeSpellSlot(
  restState: RestState,
  spellLevel: number
): RestState {
  const available = restState.spellSlots[spellLevel] || 0;
  if (available <= 0) {
    console.warn(`[REST] No spell slots available for level ${spellLevel}`);
    return restState;
  }

  return {
    ...restState,
    spellSlots: {
      ...restState.spellSlots,
      [spellLevel]: available - 1,
    },
  };
}
