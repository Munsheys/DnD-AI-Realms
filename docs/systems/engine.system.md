# Engine System

The Engine System is the "Brain" of DnD-AI-Realms. It enforces the rules of the game, manages state transitions, and serves as the ultimate authority on all mechanical outcomes.

## Purpose and Responsibilities

- **Rule Enforcement**: Calculates combat math, skill checks, and movement constraints.
- **State Management**: Orchestrates the transition between game phases (e.g., `PLAYER_INPUT` -> `RESOLUTION`).
- **Authority Hub (Engine Config)**: v4.6.3+ authoritative metadata layer defining field types, data sources (Engine vs AI), and AI permission levels. Supporting `isEntity` markers and `GenerationStrategy` (Set vs Custom Distribution).
- **Intent Evaluation**: v4.6.2 service that classifies player intent (Combat, Magic, Stealth) before mechanical resolution.
- **Diagnostic Layer**: v4.7.3 **AI Services Inspector** at `/debug/service-inspect`. Features a **Neural Infrastructure Canvas** for verifying AI chains, confirming "Zoom-to-Cursor" isolation, and sequential execution flow with deep I/O transparency.
- **Deterministic Outcomes**: Ensures that for any given state and action, the engine produces a predictable result.
- **Auth Guard**: Blocks unauthorized state mutations requested by AI or external clients.
- **Atomic Locking**: Ensures only one active turn can modify a scene at a time via Firestore transactions.

## Files Included

- [stateMachine.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/stateMachine.ts) - Core phase transition logic.
- [engineConfig.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/db/engineConfig.ts) - Authority Hub storage and synchronization.
- [diceEngine.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/diceEngine.ts) - Stochastic resolution (rolls and modifiers).
- [systemValidation.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/systemValidation.ts) - Automated authority and concurrency tests.
- [game.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/types/game.ts) - Fundamental state and phase definitions.

## Entry Points

- `createStateMachine(campaignId, sessionId)`: Initializes a new engine instance.
- `stateMachine.transition(newPhase)`: Triggers a phase change.
- `rollDice(sides)` / `performRoll(roll)`: Invokes the stochastic resolution layer.

## Exit Points

- `stateMachine.getState()`: Returns the current authoritative state.
- `getEngineConfig()`: Returns the authoritative field schema and AI permissions.
- `applyAISignals()` (via `entityHelpers.ts`): Commits validated signals to the state.

## Authority Boundaries

- **Engine-Critical**: The Engine has EXCLUSIVE authority over `hp`, `stats`, `inventory`, `location`, and `dice results`.
- **AI Restricted**: AI can only propose changes via signals; the Engine must validate them against the current state.

## AI Involvement Rules

- **Forbidden**: AI cannot decide HP changes, success/failure of rolls, or scene topology.
- **Restricted**: AI can propose entity names or descriptions, which the engine then "blesses."

## Failure Modes

- **Invalid Transition**: Attempting to move from `NARRATION` to `STATE_UPDATE` bypassing input.
- **Scene Lock Contention**: Multiple players attempting simultaneous actions in the same scene. (Mitigated by **Atomic Transaction Locks** in `route.ts`).
- **Signal Hallucination**: AI requesting a mutation on a protected field (e.g., `stats`), which the Engine must drop or **Clamp**.
- **Risk Bypass**: Creative player phrasing bypassing keyword checks. (Mitigated by **Intent-Based Risk Assessment**).

---

## SAFETY CLASSIFICATION

Status: 🔴 DO NOT TOUCH
Authority Level: Engine-Critical
AI Influence: Forbidden
State Mutation: Yes
Multiplayer Risk: High

Rules:

- 🔴 DO NOT TOUCH files protect engine authority.
- Any change to `stateMachine.ts` must be verified by `runSystemValidation()`.
- 🔴 files MUST NEVER be downgraded without justification.
