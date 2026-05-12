import { GameState, Character } from "@/lib/types/game";
import { updateEntity } from "./entityHelpers";

export type AlignmentDimension = "morality" | "order";

/**
 * Updates a character's alignment based on an action or choice.
 * Morality: -100 (Evil) to 100 (Good)
 * Order: -100 (Chaotic) to 100 (Lawful)
 */
export function updateAlignment(
  state: GameState,
  characterId: string,
  dimension: AlignmentDimension,
  delta: number
): GameState {
  const character = state.entities[characterId];
  if (!character || character.type !== "player") return state;

  const current = (character.data as any).alignment || { morality: 0, order: 0 };
  const newVal = Math.max(-100, Math.min(100, current[dimension] + delta));

  console.log(`[REPUTATION] Character ${character.name} ${dimension} shifted from ${current[dimension]} to ${newVal}`);

  return updateEntity(state, characterId, {
    data: {
      ...character.data,
      alignment: {
        ...current,
        [dimension]: newVal
      }
    } as any
  });
}

/**
 * Updates the relationship with a specific faction.
 * Not yet in global GameState, but can be triggered via character status or flags.
 */
export function updateFactionReputation(
  state: GameState,
  characterId: string,
  factionName: string,
  delta: number
): GameState {
  // TODO: Implement global faction record in GameState
  // For now, record as a World Event
  const direction = delta > 0 ? "improved" : "deteriorated";
  console.log(`[REPUTATION] Relationship with ${factionName} ${direction} by ${Math.abs(delta)}`);
  
  return state;
}

/**
 * Calculates a DC modifier based on the character's alignment relative to the situation.
 * E.g., A "Good" character might have -2 DC on a persuasion check to help an orphan.
 */
export function getAlignmentModifier(
  character: Character,
  actionType: "good" | "evil" | "lawful" | "chaotic"
): number {
  if (!character.alignment) return 0;
  
  const score = actionType === "good" || actionType === "evil" 
    ? character.alignment.morality 
    : character.alignment.order;
    
  // If the action matches character nature (e.g., Good score > 50 doing a Good action)
  if (actionType === "good" && score > 50) return -2;
  if (actionType === "evil" && score < -50) return -2;
  if (actionType === "lawful" && score > 50) return -2;
  if (actionType === "chaotic" && score < -50) return -2;
  
  // Conflicting nature
  if (actionType === "good" && score < -50) return 2;
  if (actionType === "evil" && score > 50) return 2;

  return 0;
}
