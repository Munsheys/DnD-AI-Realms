# DnD-AI-Realms Codebase Audit & Architecture Explanation

This document serves as an exhaustive technical reference for the DnD-AI-Realms project. It details every core system, file responsibility, architectural relationship, and safety guidelines for modification.

---

## 1. Core Systems Overview

Theoretical foundation of the engine:

- **Mathematical Determinism**: All mechanical outcomes (HP, Combat, Moves) are calculated by the engine _before_ AI narration is generated.
- **Engine Authority**: The LLM (AI) is a "constrained narrator." It can describe _how_ things happen but cannot override _what_ happened according to the engine.
- **State-Synchronized UI**: The UI reacts to a single source of truth (`GameState`), ensuring all players see consistent results.

---

## 2. System Audit: Types (`lib/types/`)

The structural contract for the entire application.

### [game.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/types/game.ts)

- **Responsibility**: Defines the top-level `GameState`, `Phase`, `Memory`, and `ActionIntent`.
- **Key Item**: `GameState.sceneLocks` (Hardening 4.6+) - Prevents concurrent state updates via per-scene locking.
- **Key Item**: `INTENT_EVALUATION` phase - Intercepts player input for AI classification before engine processing.

### [entity.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/types/entity.ts)

- **Responsibility**: Schema for every world object (Players, NPCs, Enemies, Items, Spells, Locations).
- **Architecture**: All objects are subclasses of `WorldEntity`, allowing polymorphic interaction (e.g., any entity can be stored in a scene's `childEntityIds`).

### [ai.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/types/ai.ts)

- **Responsibility**: Defines `AIChatSignals` - the JSON payload emitted by the LLM to request state changes.
- **Engine Authority**: Contains `validateSignals`, the primary gatekeeper against AI hallucinations.

### [lobby.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/types/lobby.ts)

- **Responsibility**: Types for the pre-game state, including player drafts and campaign configuration.

---

## 3. System Audit: Game Engine (`lib/game/`)

The "Brain" of the application.

### [stateMachine.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/stateMachine.ts)

- **Function**: `createStateMachine`, `transitionTo`.
- **Role**: Enforces the phase lifecycle: `NARRATION` → `PLAYER_INPUT` → `INTENT_EVALUATION` → `RESOLUTION` → `STATE_UPDATE`.
- **Safety**: DO NOT manually change `state.phase` outside the machine.

### [sceneManager.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/sceneManager.ts)

- **Function**: `processPlayerAction`, `transitionToScene`.
- **Logic**: Enforces turn limits for travel (e.g., 3-turn cooldown) and propagates "Danger Level" to adjacent scenes.
- **Safety**: Authoritative gate for all world movement.

### [promptEngine.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/promptEngine.ts)

- **Function**: `compilePrompt`.
- **Logic**: Injects state, memories, and `EngineDirective` into the LLM prompt.
- **Hardening 4.6**: Implements `MEMORY_READ_BUDGET` (2000 chars) with tiered trimming (soft canon -> rumors).

### [combatLogic.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/combatLogic.ts)

- **Function**: `checkCombatProbability`, `startCombat`, `resolveCombat`.
- **Logic**: Stochastic trigger based on scene Danger Level vs a "Safety Roll." Defines turn order and initiative.

### [entityHelpers.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/entityHelpers.ts)

- **Function**: `applyAISignals`, `recordWorldEvent`.
- **Logic**: The bridge where valid AI signals become State mutations.
- **Hardening 4.6**: `Canon Conflict Resolution` - New Hard Canon suppressed contradictory old Soft Canon or Rumors.

### [graphGenerator.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/graphGenerator.ts)

- **Function**: `generateSceneGraph`.
- **Logic**: Seeded procedural generation of a non-linear world map with collision avoidance and tension scaling.

### [lobbyManager.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/lobbyManager.ts)

- **Function**: `startGame`.
- **Role**: The "Compiler" - converts player drafts and world configs into the initial `GameState`.

---

## 4. System Audit: AI & LLM (`lib/llm/`)

### [orchestrator.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/llm/orchestrator.ts)

- **Role**: Agnostic adapter for Google (Gemini) and OpenAI (GPT-4) SDKs.

### [narratorService.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/llm/narratorService.ts)

- **Function**: `generateValidatedNarration`.
- **Logic**: Orchestrates LLM calls, parses `__SIGNALS__` blocks, and handles recursive retries for invalid JSON.

---

## 5. System Audit: Persistence (`lib/db/`)

### [games.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/db/games.ts)

- **Role**: Firebase Firestore CRUD for active `GameState` records.

### [saveManager.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/db/saveManager.ts)

- **Role**: Manages manual and automatic "Save Slots" (Snapshots of state).

---

## 6. System Audit: Interaction Layer (`app/api/` & `app/(app)/`)

### [app/api/chat/route.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/app/api/chat/route.ts)

- **The Core Loop**:
  1.  Fetch State.
  2.  Check Scene Lock (4.6).
  3.  Classify Intent (AI Step 1).
  4.  Authorize Action (Engine).
  5.  Execute Logic (Engine).
  6.  Generate Narration (AI Step 2).
  7.  Validate & Apply Signals.
  8.  Release Lock & Stream Response.

### [GameSession.tsx](file:///d:/Work/Personal/WebDev/dnd-web-game/components/game/GameSession.tsx)

- **Role**: Primary UI controller for the chat and sidebar layout. Parses choices and handles streaming updates.

### [SceneGraph.tsx](file:///d:/Work/Personal/WebDev/dnd-web-game/components/game/SceneGraph.tsx)

- **Role**: Visual world map rendering, highlighting discovered paths and current location.

---

## 7. Interpretive AI Standards (v4.6+)

These are the "Absolute Invariants" for the Anti-Gravity narrator:

- **Absolute Engine Authority**: The engine is the sole source of truth. The AI never "decides" outcomes.
- **Structured Intent Evaluation**: During the `INTENT_EVALUATION` phase, the AI must output ONLY structured analysis (classification + proposals) with zero flavor text.
- **Segmented Narration**: Output must be split into `[ACTION]` (describing the attempt and tension) and `[RESOLUTION]` (describing the engine-confirmed result).
- **Hard Canon Dominance**: Hard Canon established by the engine silently suppresses contradictory Soft Canon or AI-generated Rumors.
- **Memory Read Budget**: The prompt engine enforces a 2000-character limit on context, using tiered trimming to preserve critical hard canon.
- **Replacement Readiness**: All AI output must be deterministic given identical prompts; the system relies on structured logic, not stylistic dependency.

---

## 8. Modification Safety & Best Practices

| Action                          | Safety Level | Guideline                                                           |
| :------------------------------ | :----------- | :------------------------------------------------------------------ |
| **Adding a new Spell**          | SAFE         | Define in `lib/types/entity.ts`, add to `characterCreation.ts`.     |
| **Changing Combat Probability** | MODERATE     | Edit `combatLogic.ts`. Test via Phase 6 checks.                     |
| **Modifying State Schema**      | CRITICAL     | Must update `GameState` type AND all persistence adapters.          |
| **Altering AI Prompts**         | MODERATE     | Edit `promptEngine.ts`. Ensure `EngineDirective` types are handled. |
| **Updating Scene Transitions**  | HIGH         | Edit `sceneManager.ts`. Verify turn limits are still enforced.      |

> [!IMPORTANT] > **NEVER** trust the AI to tell you what a character's HP is. Always read it from `gameState.entities[id].data.hp`.

> [!CAUTION]
> Hardening 4.6+ requires that any mutation to state _within_ a chat turn respects the `sceneLocks`. Bypassing this will lead to race conditions in multiplayer.

---

## 9. Debug Tooling (Non-Authoritative)

The following debug pages provide **read-only observability** into the engine's internal state. These tools are designed for developers to inspect engine behavior without mutating it.

### [/debug/dm-sandbox](file:///d:/Work/Personal/WebDev/dnd-web-game/app/debug/dm-sandbox/page.tsx)

- **Purpose**: Test player input → intent classification → engine decision → AI narration flow.
- **Features**:
  - Submit raw player input and observe the full engine cycle.
  - View segmented AI output (`[ACTION]` vs `[RESOLUTION]`).
  - Inspect internal signals (ActionIntent, entity modifications, memory proposals).
  - Monitor engine status (phase, memory budget, LLM gating).
- **Critical Invariant**: Reuses `/api/chat` without mock shortcuts. All state changes are authoritative.

### [/debug/scene-graph](file:///d:/Work/Personal/WebDev/dnd-web-game/app/debug/scene-graph/page.tsx)

- **Purpose**: Visualize the world structure and inspect entity details.
- **Features**:
  - Display all scenes with danger levels, turn counters, and connections.
  - Select any entity to view its raw JSON state.
  - Real-time updates (polls `/api/debug/state` every 5 seconds).
- **Critical Invariant**: Read-only. No mutation buttons or "fix" actions.

### [/api/debug/state](file:///d:/Work/Personal/WebDev/dnd-web-game/app/api/debug/state/route.ts)

- **Purpose**: Fetch the raw `GameState` for a given campaign ID.
- **Usage**: `GET /api/debug/state?campaignId=<id>`
- **Safety**: Read-only endpoint. Does not modify state.

### [lib/game/systemValidation.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/systemValidation.ts)

- **Purpose**: Automated validation suite for core engine systems.
- **Tests**:
  - **Engine Authority**: Verifies `applyAISignals` blocks unauthorized mutations (HP, stats).
  - **Memory Stress**: Injects 100+ soft memories and confirms budget trimming preserves hard canon.
  - **Concurrency**: Validates scene locks and action queuing.
- **Endpoint**: `/api/test/verif-system`

### Engine Observability Guarantees

> [!IMPORTANT] > **The AI may never infer state. It may only restate engine-provided state or request clarification.**

All debug tools expose the following invariants:

1. **No State Mutation**: Debug pages cannot alter `GameState`. They are strictly observational.
2. **No Engine Bypass**: Debug routes respect all guards (scene locks, phase transitions, signal validation).
3. **Deterministic Prompts**: Given identical state, the `compilePrompt` function produces identical output.
4. **LLM Gating**: `AUTO_ALLOW` and `DENY` decisions skip LLM calls entirely, as verified by `systemValidation.ts`.

---

## 10. Verification Report (v4.6+)

### System Validation Results

All core systems passed automated validation:

| Test                  | Status  | Details                                                                               |
| :-------------------- | :------ | :------------------------------------------------------------------------------------ |
| **Engine Authority**  | ✅ PASS | AI signals attempting to mutate HP/stats were blocked by `applyAISignals`.            |
| **Memory Budget**     | ✅ PASS | Hard canon preserved; soft memories trimmed to fit `MEMORY_READ_BUDGET` (2000 chars). |
| **Concurrency**       | ✅ PASS | Scene locks engaged; actions queued correctly during overlapping requests.            |
| **LLM Gating**        | ✅ PASS | `AUTO_ALLOW` and `DENY` skip LLM calls as expected.                                   |
| **Intent Evaluation** | ✅ PASS | `INTENT_EVALUATION` phase correctly classifies and gates actions before resolution.   |

### Debug Pages Validation

| Page                 | Status        | Verification                                                            |
| :------------------- | :------------ | :---------------------------------------------------------------------- |
| `/debug/dm-sandbox`  | ✅ FUNCTIONAL | Submits actions via `/api/chat`, displays signals and engine decisions. |
| `/debug/scene-graph` | ✅ FUNCTIONAL | Fetches state from `/api/debug/state`, displays scenes and entities.    |

### Post-Instrumentation Guarantees

- Debug UI does not mutate state.
- Debug routes bypass no guards.
- Stress tests passed post-instrumentation.
- Engine behavior is explainable frame-by-frame.
