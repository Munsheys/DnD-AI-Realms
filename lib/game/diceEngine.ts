import { DiceRoll } from "@/lib/types/game";

/**
 * Generates a random dice roll
 */
export function rollDice(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

/**
 * Performs a full dice roll with modifiers
 */
export function performRoll(roll: DiceRoll): DiceRoll {
  const diceValue = parseInt(roll.type.substring(1)); // "d20" -> 20
  const rawRoll = rollDice(diceValue);
  const total = rawRoll + roll.modifier;

  return {
    ...roll,
    result: total,
    naturalResult: rawRoll,
    success: total >= roll.difficultyClass,
  };
}

/**
 * Calculates modifier from a stat value (D&D 5e formula)
 */
export function getStatModifier(statValue: number): number {
  return Math.floor((statValue - 10) / 2);
}

/**
 * Determines initiative order based on DEX
 */
export function calculateInitiative(
  characters: Array<{ id: string; stats: { dex: number } }>
): string[] {
  const initiatives = characters.map((char) => ({
    id: char.id,
    initiative: rollDice(20) + getStatModifier(char.stats.dex),
  }));

  // Sort descending by initiative
  initiatives.sort((a, b) => b.initiative - a.initiative);

  return initiatives.map((i) => i.id);
}

/**
 * Determines if an action requires a roll
 */
export function requiresRoll(action: string): {
  required: boolean;
  type?: DiceRoll["type"];
  stat?: "str" | "dex" | "con" | "int" | "wis" | "cha";
} {
  const actionLower = action.toLowerCase();

  // Combat actions
  if (actionLower.includes("attack") || actionLower.includes("strike")) {
    return { required: true, type: "d20", stat: "str" };
  }

  // Stealth/agility
  if (actionLower.includes("sneak") || actionLower.includes("dodge")) {
    return { required: true, type: "d20", stat: "dex" };
  }

  // Magic
  if (actionLower.includes("cast") || actionLower.includes("spell")) {
    return { required: true, type: "d20", stat: "int" };
  }

  // Persuasion/deception
  if (actionLower.includes("persuade") || actionLower.includes("bluff")) {
    return { required: true, type: "d20", stat: "cha" };
  }

  // Investigation
  if (actionLower.includes("search") || actionLower.includes("investigate")) {
    return { required: true, type: "d20", stat: "int" };
  }

  return { required: false };
}
