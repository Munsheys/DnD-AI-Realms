# File: sceneManager.ts

**Path**: `lib/game/sceneManager.ts`

## Purpose

The `sceneManager` handles the mechanics of traveling through the world graph and validates whether player intents are physically possible within the current scene context.

## Architectural Role

**Navigation & Gating**: Ensures that movement is deterministic and follows the world topology. It prevents "teleportation" and enforces narrative pacing through turn-count gates.

## Interactions

- **Scene System**: Implements the logic defined in the system documentation.
- **Combat System**: Triggers combat checks during scene transitions or high-risk actions.
- **Entity System**: Lookups up `Location` and `Player` entities to determine positions.

## Function Breakdown

### `transitionToScene(state, userId, newSceneId, force)`

**Description**: The authoritative method for moving a player between locations.
**Logic**:

1. Validates the connection between existing and target scenes.
2. Checks the 3-turn goal gate (unless `force` is true).
3. Updates `playerPositions` in the state.
4. Propagates danger to neighboring nodes.
5. Evicts or activates scene-specific memories.

### `validateIntent(state, intent)`

**Description**: Predicate that checks if a proposed action (e.g., movement, combat) is mechanically valid in the current state.
**Logic**: Blocks movement if in combat, blocks PvP if disabled in the campaign seed, and verifies connectivity for movement actions.

### `processPlayerAction(state, userId, actionText, aiRequestedCombatCheck, intent)`

**Description**: High-level wrapper that coordinates danger accumulation and combat triggering based on player input.

## Execution Flow (Plain English)

1. A player clicks a "New Room" on the map or types "Move to the forest".
2. The UI or Chat API calls `transitionToScene`.
3. The engine checks if the forest is connected to the current room.
4. The engine checks if the player has been in the current room for at least 3 turns.
5. If allowed, the engine updates the player's position.
6. The engine then "shatters" the danger from the current room into the forest, making it slightly more dangerous if the current room was high-tension.
7. Finally, it rolls to see if an ambush occurs upon entry.

---

## SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: Engine
AI Influence: Forbidden
State Mutation: Yes
Multiplayer Risk: High

Rules:

- 🔴 ALWAYS ensure danger propagation decay is calibrated to prevent the entire world from reaching 1.0 danger too quickly.
- 🔴 NEVER disable the `connectedLocationIds` check in `transitionToScene`.
