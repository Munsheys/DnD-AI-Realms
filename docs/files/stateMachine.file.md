# File: stateMachine.ts

**Path**: `lib/game/stateMachine.ts`

## Purpose

The `StateMachine` is the core orchestrator of the game's lifecycle. It ensures that the game transitions through phases (Narration, Player Input, Resolution, etc.) in a deterministic and valid manner, upholding the integrity of the game loop.

## Architectural Role

**Engine Core**: Acts as the gatekeeper for all state mutations and phase transitions. It is the primary mechanism for enforcing the "Engine Authority" model.

## Interactions

- **UI**: The UI reacts to the `phase` property emitted by the state machine to lock/unlock interactive elements.
- **AI**: The AI Narrator is only invoked when the machine is in specific phases (e.g., `NARRATION` or `INTENT_EVALUATION`).
- **Persistence**: The state machine's internal `currentState` is what is saved to the database.

## Function Breakdown

### `createStateMachine(campaignId, sessionId, entities)`

**Description**: Factory function to initialize a new game session with a starting state.
**Logic**: Sets the phase to `NARRATION` and initializes the basic `GameState` structure.

### `StateMachine.transition(newPhase)`

**Description**: Attempts to move the game to a new phase.
**Gate**: Checks `canTransition` to ensure the move is valid (e.g., cannot go from `INIT` directly to `RESOLUTION`).
**Returns**: A success flag and an optional error message if the transition is blocked.

### `StateMachine.updateState(updates)`

**Description**: Authoritatively applies partial updates to the game state.
**Gate**: Strictly blocks updates if the current phase is NOT `STATE_UPDATE`. This prevents race conditions or unauthorized mutations during narration or input phases.

## Execution Flow (Plain English)

1. The game starts in the `INIT` phase.
2. The engine logic moves the machine to `NARRATION`, where the AI describes the scene.
3. Once narration is complete, the machine transitions to `PLAYER_INPUT`.
4. The player submits an action, moving the machine to `INTENT_EVALUATION`.
5. The engine (optionally with AI help) evaluates the intent and transitions to `RESOLUTION`.
6. Results (damage, movement, etc.) are calculated, and the machine enters `STATE_UPDATE`.
7. The `updateState` method is called to apply the changes.
8. The machine moves to `CHECK_END` to see if the session is over, then loops back to `NARRATION`.

---

## SAFETY CLASSIFICATION

Status: 🔴 DO NOT TOUCH (Engine Critical)
Authority Level: Engine
AI Influence: Forbidden
State Mutation: Authoritative Source
Multiplayer Risk: High

Rules:

- 🔴 NEVER bypass the `canTransition` check.
- 🔴 NEVER allow `updateState` to be called outside of the `STATE_UPDATE` phase.
- 🔴 Any change to the phase list in `canTransition` must be documented in `docs/audit.md` as an architecture-altering change.
