import { GameState, Character, Enemy } from "@/lib/types/game";
import { calculateInitiative } from "./diceEngine";

/**
 * Starts a combat encounter
 */
export function startCombat(
  state: GameState,
  characters: Character[],
  enemies: Enemy[]
): GameState {
  // 1. Combine all combatants for initiative roll
  const combatants = [
    ...characters.map((c) => ({ id: c.id, stats: c.stats })),
    ...enemies.map((e) => ({ id: e.id, stats: e.stats })),
  ];

  // 2. Roll Initiative
  const turnOrder = calculateInitiative(combatants);

  // 3. Return updated state
  return {
    ...state,
    phaseType: "PRIORITY",
    turnOrder,
    activeCharacterId: turnOrder[0],
    combat: {
      isActive: true,
      round: 1,
      enemies: enemies,
    },
  };
}

/**
 * Advances to the next turn in combat
 */
export function nextCombatTurn(state: GameState): GameState {
  if (!state.combat.isActive || state.turnOrder.length === 0) return state;

  const currentIndex = state.turnOrder.indexOf(state.activeCharacterId || "");
  const nextIndex = (currentIndex + 1) % state.turnOrder.length;
  const nextId = state.turnOrder[nextIndex];

  // Check round increment (wrapped back to start)
  const nextRound =
    nextIndex === 0 ? state.combat.round + 1 : state.combat.round;

  return {
    ...state,
    activeCharacterId: nextId,
    combat: {
      ...state.combat,
      round: nextRound,
    },
  };
}
