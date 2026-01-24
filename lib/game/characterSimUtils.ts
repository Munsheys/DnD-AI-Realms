import { Class } from "@/lib/types/entity";

/**
 * Gets the Hit Die value for a given character class
 */
export function getHitDieValue(characterClass: Class): number {
  switch (characterClass) {
    case 'barbarian': return 12;
    case 'fighter':
    case 'paladin':
    case 'ranger': return 10;
    case 'bard':
    case 'cleric':
    case 'druid':
    case 'monk':
    case 'rogue':
    case 'warlock': return 8;
    case 'sorcerer':
    case 'wizard': return 6;
    default: return 8;
  }
}

/**
 * Calculates the maximum Hit Points for a character based on class, level, and Constitution score.
 * Formula: (Max Hit Die at lvl 1) + (Average Hit Die rounded up at higher lvls) + (Con Mod * level)
 */
export function calculateMaxHP(characterClass: Class, level: number, conScore: number): number {
  const conMod = Math.floor((conScore - 10) / 2);
  const hitDieValue = getHitDieValue(characterClass);
  
  // Level 1: Max Hit Die + Con Modifier
  let totalHP = hitDieValue + conMod;
  
  // Higher Levels: Average Hit Die (rounded up) + Con Modifier
  if (level > 1) {
    const fixedValue = Math.ceil((hitDieValue + 1) / 2); // 6 for d10, 5 for d8, etc.
    totalHP += (level - 1) * (fixedValue + conMod);
  }
  
  return Math.max(1, totalHP);
}
