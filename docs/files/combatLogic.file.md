# File: combatLogic.ts

**Path**: `lib/game/combatLogic.ts`

## Purpose

This file contains the "Mechanical Heart" of the combat system, specifically the logic for when combat starts and how the turn order is initialized.

## Architectural Role

**Risk Evaluator**: Translates ambiguous player actions and scene tension into concrete mechanical triggers (Combat Yes/No).

## Interactions

- **Combat System**: Implements the core logic of the system.
- **Dice Engine**: Uses `calculateInitiative` for turn order.
- **Scene Manager**: Called during transitions or player actions to check for conflict.

## Function Breakdown

### `checkCombatProbability(dangerLevel)`

**Description**: The "Dual-Dice" probability check.
**Logic**: Generates a `dangerRoll` (1 to danger*10) and a `safetyRoll` (1 to safety*10). If danger wins, combat triggers. This creates a "rising tension" feel where higher danger levels make safety rolls increasingly unlikely to win.

### `assessActionRisk(actionText)`

**Description**: Keyword-based danger weight assignment.
**Logic**: Maps words like "attack" (+0.25) or "sneak" (+0.05) to numerical danger increments. This ensures that player behavior directly influences the probability of combat.

### `startCombat(state, sceneId, players, enemies)`

**Description**: Authoritatively initializes the combat state for a scene.
**Logic**: Aggregates combatants, rolls initiative for all, and populates the `activeCombats` record.

## Execution Flow (Plain English)

1. A player types "I attack the merchant!".
2. The engine calls `assessActionRisk("I attack the merchant!")`, which returns 0.25.
3. The current scene's `dangerLevel` is incremented by 0.25 (e.g., from 0.4 to 0.65).
4. `checkCombatProbability(0.65)` is called.
5. `dangerRoll` (range 1-6) vs `safetyRoll` (range 1-3) occurs.
6. If the `dangerRoll` is higher, the engine then calls `startCombat`.
7. Initiative is rolled, and the game phase moves to `INTENT_EVALUATION` for the first character in turn.

---

## SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: Engine
AI Influence: Forbidden
State Mutation: Yes
Multiplayer Risk: Medium

Rules:

- 🔴 ALWAYS keep the `assessActionRisk` keyword list synced with the narrative instructions provided to the LLM so the AI knows what behaviors are risky.
- 🔴 NEVER modify the dual-dice formula without stress-testing the probability curve in the sandbox.
