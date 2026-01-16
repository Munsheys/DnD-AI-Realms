# Combat System

The Combat System governs the transition from exploration to conflict. It uses a stochastic "Dual-Dice" probability model based on scene danger levels and player actions to determine when combat begins and how it is resolved.

## Purpose and Responsibilities

- **Conflict Triggering**: Calculates the probability of combat using `dangerRoll` vs `safetyRoll`.
- **Risk Assessment**: Analyzes player action text to increment scene danger levels (e.g., "attack" adds more risk than "observe").
- **Initiative Management**: Determines turn order based on DEX modifiers and d20 rolls.
- **Scene-Local Combat**: Manages multiple concurrent combats across different scenes in the world graph.
- **Outcome Resolution**: Resets scene danger levels upon combat completion.

## Files Included

- [combatLogic.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/combatLogic.ts) - Core probability and encounter management.

## Entry Points

- `checkCombatProbability(dangerLevel)`: Performs a stochastic check for encounter initiation.
- `shouldAutoTriggerCombat(dangerLevel, difficulty)`: Checks for involuntary combat based on scene difficulty.
- `assessActionRisk(actionText)`: Returns a danger increment (0.0 - 0.3) based on action intensity.

## Exit Points

- `CombatCheckResult`: Details of the probability roll.
- `activeCombats[sceneId]`: Updates to the combat state within the game state.

## Authority Boundaries

- **Mechanical Fact**: The Engine (Combat System) decides if combat starts. AI cannot "narrate" a combat into existence without an engine trigger.
- **Roll Authority**: Combat initiative and resolution are calculated by the engine using the `Dice Engine`.

## AI Involvement Rules

- **Propose ONLY**: AI can request a combat check via signals, but the engine performs the actual roll.
- **Flavor**: AI describes the opening of the conflict and the actions within it, but the engine determines the initiative order.

## Failure Modes

- **Tied Rolls**: If `dangerRoll === safetyRoll`, combat is avoided.
- **Danger Lock**: If danger level reaches 1.0, combat becomes highly probable every turn. (Mitigated by resetting danger on successful resolution or rest).

---

## SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: Engine
AI Influence: Forbidden
State Mutation: Yes
Multiplayer Risk: Medium

Rules:

- 🔴 ALWAYS use `assessActionRisk` before incrementing scene danger to maintain mechanical balance.
- 🔴 NEVER allow AI to override the `combatTriggered` boolean.
