import { Phase, GameState, PhaseType } from "@/lib/types/game";

export class StateMachine {
  private currentState: GameState;

  constructor(initialState: GameState) {
    this.currentState = initialState;
  }

  /**
   * Validates if a phase transition is allowed
   */
  canTransition(from: Phase, to: Phase): boolean {
    const validTransitions: Record<Phase, Phase[]> = {
      INIT: ["NARRATION"],
      NARRATION: ["PLAYER_INPUT"],
      INTENT_EVALUATION: ["RESOLUTION", "PAUSED"], // NEW: Intent can resolve or pause
      PLAYER_INPUT: ["INTENT_EVALUATION", "RESOLUTION"], // NEW: Successive flow
      RESOLUTION: ["STATE_UPDATE"],
      STATE_UPDATE: ["CHECK_END"],
      CHECK_END: ["NARRATION", "END_SESSION"],
      END_SESSION: [],
      PAUSED: ["PLAYER_INPUT", "NARRATION", "INTENT_EVALUATION"],
    };

    return validTransitions[from]?.includes(to) ?? false;
  }

  /**
   * Attempts to transition to a new phase
   */
  transition(newPhase: Phase): { success: boolean; error?: string } {
    if (!this.canTransition(this.currentState.phase, newPhase)) {
      return {
        success: false,
        error: `Invalid transition: ${this.currentState.phase} -> ${newPhase}`,
      };
    }

    this.currentState.phase = newPhase;
    return { success: true };
  }

  /**
   * Gets the current phase
   */
  getCurrentPhase(): Phase {
    return this.currentState.phase;
  }

  /**
   * Gets the full game state
   */
  getState(): GameState {
    return { ...this.currentState };
  }

  /**
   * Updates game state (used during STATE_UPDATE phase)
   */
  updateState(updates: Partial<GameState>): void {
    if (this.currentState.phase !== "STATE_UPDATE") {
      throw new Error("State updates only allowed during STATE_UPDATE phase");
    }
    this.currentState = { ...this.currentState, ...updates };
  }

  /**
   * Checks if all players have submitted actions (for SIMULTANEOUS mode)
   */
  allPlayersReady(playerStates: { hasSubmittedAction: boolean }[]): boolean {
    return playerStates.every((p) => p.hasSubmittedAction);
  }

  /**
   * Advances to next player in PRIORITY mode
   */
  nextTurn(): string | null {
    if (this.currentState.phaseType !== "PRIORITY") {
      throw new Error("nextTurn only valid in PRIORITY mode");
    }

    const currentIndex = this.currentState.turnOrder.findIndex(
      (id) => id === this.currentState.activeCharacterId
    );

    const nextIndex = (currentIndex + 1) % this.currentState.turnOrder.length;
    const nextCharacterId = this.currentState.turnOrder[nextIndex];

    this.currentState.activeCharacterId = nextCharacterId;
    return nextCharacterId;
  }

  /**
   * Determines if combat/priority mode should end
   */
  shouldEndPriorityMode(
    enemiesDefeated: boolean,
    partyWiped: boolean
  ): boolean {
    return enemiesDefeated || partyWiped;
  }

  /**
   * Forcing state override (for dev/testing/admin tools)
   */
  overrideState(newState: GameState): void {
    this.currentState = newState;
  }
}

// NEW: Import type to help with signatures
import { WorldEntity } from "@/lib/types/entity";

/**
 * Factory function to create a new game state machine
 */
export function createStateMachine(
  campaignId: string,
  sessionId: string,
  initialEntities: Record<string, WorldEntity> = {} // NEW: Allow bootstrapping
): StateMachine {
  const initialState: GameState = {
    campaignId,
    sessionId,
    phase: "INIT",
    phaseType: "SIMULTANEOUS",
    turnOrder: [],
    scene: {
      description: "",
      location: "Starting Area",
    },
    pendingRolls: [],
    campaignSeed: {
      theme: "High Fantasy",
      worldTension: 10,
      majorNPCs: [],
      questFlags: {},
      worldEvents: [],
      pvpEnabled: false,
    },
    worldFlags: {}, // Keep for backward compat
    entities: initialEntities, // NEW: Use provided entities
    activeCombats: {},
    pendingActions: {},
    playerPositions: {},
    memories: [],
    narrativeAnchors: [],
    turnCount: 0,
    timeOfDay: "Morning",
    sceneLocks: {},
  };

  return new StateMachine(initialState);
}
