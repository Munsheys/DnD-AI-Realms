# Scene System

The Scene System manages the world's topology, navigation rules, and spatial logic. it handles the procedural generation of the world map and ensures that player movement respects engine constraints like connectivity and turn limits.

## Purpose and Responsibilities

- **World Generation**: Procedurally generates a non-linear graph of scenes (Spine & branches) with collision avoidance.
- **Navigation Management**: Validates transitions between connected scenes.
- **Danger Propagation**: Dynamically adjusts danger levels in adjacent scenes based on player activity.
- **Goal Gating**: Blocks scene exit until mandatory engine goals (e.g., spending 3 turns or completing an objective) are met.

## Files Included

- [sceneManager.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/sceneManager.ts) - Transition logic, intent validation, and danger propagation.
- [graphGenerator.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/graphGenerator.ts) - Seeded procedural generation of the world map.
- [SceneGraph.tsx](file:///d:/Work/Personal/WebDev/dnd-web-game/components/game/SceneGraph.tsx) - Visual rendering of the world map.

## Entry Points

- `generateSceneGraph(options)`: Creates the initial world state.
- `transitionToScene(state, userId, targetId)`: Moves a player to a new location.
- `processPlayerAction(...)`: Evaluates actions for movement or exploration intent.

## Exit Points

- `SceneOperationResult`: Contains the updated state and whether combat was triggered during entry.

## Authority Boundaries

- **Spatial Authority**: The Engine (Scene System) decides which scenes are connected. AI cannot "invent" a door where one doesn't exist without engine blessing.
- **Turn Gating**: The Engine strictly enforces the 3-turn minimum stay in a scene to prevent "fast-travel" abuse.

## AI Involvement Rules

- **Propose ONLY**: AI can propose "dynamic growth" (new scenes) during exploration, but the engine must use `addDynamicScene` to place the node and update connectivity.
- **Flavor**: AI narrates the transition but does not decide the success of the movement.

## Failure Modes

- **Orphaned Scene**: A procedurally generated branch that becomes unreachable due to collision logic. (Mitigated by brute-force placement retries).
- **Navigation Loop**: Players trapped in a scene because they can't meet the goal. (Mitigated by `force` flag in admin tools).

---

## SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: Engine
AI Influence: Allowed (Proposals)
State Mutation: Yes (Topology & Location)
Multiplayer Risk: High

Rules:

- 🔴 NEVER bypass the turn counter check without an explicit override.
- Any change to the 2D spatial logic in `graphGenerator.ts` must be verified in the `/debug/scene-graph` tool.
