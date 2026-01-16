# Entity System

The Entity System provides a unified framework for all objects in the game world, including Players, NPCs, Enemies, Items, Spells, and Locations. It uses a polymorphic `WorldEntity` structure to ensure consistent interaction across different systems.

## Purpose and Responsibilities

- **Unified Registry**: Manages a flat map of all entities in the `GameState`.
- **Schema Enforcement**: Defines strict interfaces and AI authority via the **Engine Config**.
- **Reference Librarian Layer**: v4.6.3 system that separates schema definition (Config) from content blueprints (Reference DB).
- **Action Isolation**: Standalone `ACTION` entities that serve as reusable mechanical blueprints for items and enemies.
- **Entity Clamping**: v4.6.2 protection layer that authoritatively constrains AI-proposed stats to engine-safe ranges.
- **Procedural Generation**: Simulates the creation of new entities while prioritizing **Linking** to existing Reference DB templates.
- **Damage Type Entities**: v4.6.5 formalization of damage types as first-class entities with metadata (e.g., `isElemental`, `resistanceMultiplier`), integrated into `WEAPON` and `ACTION` schemas.

## Files Included

- [entity.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/types/entity.ts) - Global entity schemas and type guards.
- [commonReferenceDB.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/commonReferenceDB.ts) - Reference DB accessors and AI summary logic.
- [reference.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/db/reference.ts) - Firestore storage for blueprints and high-level mappings.
- [entityHelpers.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/entityHelpers.ts) - CRUD logic and signal application.
- [generationSim.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/generationSim.ts) - Mock and procedural generation logic.

## Entry Points

- `addEntity(state, entity)`: Registers a new world object.
- `updateEntity(state, id, updates)`: Modifies an existing entity with validation.
- `simulateItemGeneration(options)` / `simulateCharacterGeneration(options)`: Procedurally constructs new world objects.

## Exit Points

- `getEntity(state, id)`: Basic lookup.
- `formatEntitiesForAI(entities)`: Serializes entities for LLM consumption.

## Authority Boundaries

- **Engine Approval**: AI-proposed entities (via signals) must be validated.
- **RESTRICTED FIELDS**: AI is strictly blocked from modifying `hp`, `stats`, or `ac` in existing entities.
- **STAT CLAMPING (v4.6.2)**: AI-proposed entity creations are clamped against engine-defined safe ranges.
- **REFERENCE LIBRARIAN (v4.6.3)**: AI is prioritized to use pre-defined **Action IDs** and **Item Templates** over generating raw mechanical JSON.

## AI Involvement Rules

- **Propose ONLY**: AI can propose names, descriptions, and creative details.
- **Mechanical Sandbox**: AI can generate enemies with specific stats in the `INTENT_EVALUATION` phase, but the engine must "bless" them before they enter the game world.

## Failure Modes

- **Orphaned Entities**: Entities without a container scene or owner ID. (Mitigated by tracking `playerPositions` and `childEntityIds`).
- **Type Mismatch**: Attempting to treat a Location like an Item. (Mitigated by comprehensive Type Guards: `isItemEntity`, etc.).

---

## SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: Backend
AI Influence: Allowed (Proposals)
State Mutation: Yes
Multiplayer Risk: High

Rules:

- 🔴 NEVER allow AI signals to mutate protected fields (`hp`, `stats`, `ac`) in `applyAISignals`.
- Any new entity type must be added to the `EntityType` union and have a corresponding `isTypeEntity` guard.
