/**
 * Weapon Action Validation Helpers
 * Validates proficiency, equipment slots, and cooldowns for weapon actions
 */

import { PlayerData, BaseCharacterData } from '@/lib/types/entity';
import { RestState, isWeaponActionAvailable } from './restSystem';

/**
 * Check if a character is proficient with a weapon type
 */
export function hasWeaponProficiency(
  character: BaseCharacterData,
  weaponType: 'simple' | 'martial'
): boolean {
  const proficiencies = character.weaponProficiencies || [];
  
  // Check for explicit proficiency
  if (proficiencies.includes(weaponType)) {
    return true;
  }
  
  // Simple weapons are baseline for most classes
  if (weaponType === 'simple') {
    // Most classes have simple weapon proficiency by default
    const simpleClasses = ['fighter', 'barbarian', 'paladin', 'ranger', 'rogue', 'monk', 'cleric', 'druid', 'bard', 'warlock'];
    return simpleClasses.includes(character.class);
  }
  
  // Martial weapons require explicit proficiency
  if (weaponType === 'martial') {
    const martialClasses = ['fighter', 'barbarian', 'paladin', 'ranger'];
    return martialClasses.includes(character.class);
  }
  
  return false;
}

/**
 * Check if a weapon is equipped in the main hand
 */
export function isInMainHand(
  character: BaseCharacterData,
  weaponId: string
): boolean {
  return character.equippedSlots?.mainHand === weaponId;
}

/**
 * Validation result for weapon action usage
 */
export interface WeaponActionValidation {
  canUse: boolean;
  reason?: string;
}

/**
 * Validate if a character can use a weapon action
 * Checks: proficiency, main-hand slot, and cooldown
 */
export function validateWeaponAction(
  character: PlayerData,
  weaponId: string,
  weaponType: 'simple' | 'martial',
  actionId: string
): WeaponActionValidation {
  // 1. Check proficiency
  if (!hasWeaponProficiency(character, weaponType)) {
    return {
      canUse: false,
      reason: `Not proficient with ${weaponType} weapons`
    };
  }
  
  // 2. Check main-hand slot
  if (!isInMainHand(character, weaponId)) {
    return {
      canUse: false,
      reason: 'Weapon must be in main hand to use weapon actions'
    };
  }
  
  // 3. Check cooldown
  if (!isWeaponActionAvailable(actionId, character.restState)) {
    return {
      canUse: false,
      reason: 'Action is on cooldown (requires short rest)'
    };
  }
  
  return { canUse: true };
}

/**
 * Get all available weapon actions for a character's main-hand weapon
 */
export function getAvailableWeaponActions(
  character: PlayerData,
  weaponActions: string[], // Array of action IDs from weapon
  weaponType: 'simple' | 'martial'
): { actionId: string; available: boolean; reason?: string }[] {
  return weaponActions.map(actionId => {
    const validation = validateWeaponAction(
      character,
      character.equippedSlots?.mainHand || '',
      weaponType,
      actionId
    );
    
    return {
      actionId,
      available: validation.canUse,
      reason: validation.reason
    };
  });
}

/**
 * Check if a character has any equipment in a specific slot
 */
export function getEquippedItem(
  character: BaseCharacterData,
  slot: keyof BaseCharacterData['equippedSlots']
): string | undefined {
  return character.equippedSlots?.[slot];
}

/**
 * Equip an item to a specific slot
 * Returns updated character data
 */
export function equipItem(
  character: BaseCharacterData,
  itemId: string,
  slot: keyof BaseCharacterData['equippedSlots']
): BaseCharacterData {
  return {
    ...character,
    equippedSlots: {
      ...character.equippedSlots,
      [slot]: itemId
    }
  };
}

/**
 * Unequip an item from a specific slot
 */
export function unequipItem(
  character: BaseCharacterData,
  slot: keyof BaseCharacterData['equippedSlots']
): BaseCharacterData {
  const newSlots = { ...character.equippedSlots };
  delete newSlots[slot];
  
  return {
    ...character,
    equippedSlots: newSlots
  };
}
