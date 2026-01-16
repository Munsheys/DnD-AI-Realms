# Persistence System

The Persistence System manages the long-term storage of `GameState`, `Campaigns`, and `Lobbies` using Google Cloud Firestore. It ensures that the world state is synchronized across multi-player clients and preserved between sessions.

## Purpose and Responsibilities

- **State Synchronization**: Real-time CRUD for active game states.
- **Atomic Operations**: v4.6.2 transition to `runTransaction`. Ensures multi-field updates (locks, entities, memories) are committed as a single atomic unit.
- **Save Management**: Creates and restores "Save Slots" (Autosaves and Manual saves).
- **Static Reference Data**: (Partial) Management of static world data like races, spells, and items (which are then instantiated into the engine).

## Files Included

- [games.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/db/games.ts) - Active game state persistence.
- [saveManager.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/db/saveManager.ts) - Snapshot and recovery logic.
- [firebase.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/firebase.ts) - Firebase SDK initialization.

## Entry Points

- `createGame(state)`: Persists a new game state to Firestore.
- `runInTransaction(callback)`: Executes a set of operations atomically (v4.6.2).
- `saveGame(id, slotId, state)`: Creates a named snapshot of a game state.

## Exit Points

- `getGame(id)`: Retrieves the authoritative state from Firestore.
- `listSaves(id)`: Returns all snapshots for a campaign.

## Authority Boundaries

- **Storage Gate**: The Persistence System is the final "sink" for the Engine's authority.
- **No Logic**: This system should contain ZERO game logic. It is strictly a data transfer layer.

## AI Involvement Rules

- **Forbidden**: AI never interacts with the persistence layer directly. AI-generated memories must be validated by the engine before being saved.

## Failure Modes

- **Firestore Throttling**: Rapid updates causing write limits. Mitigated by `updateDoc` patches and debounced saves.
- **Data Race (Resolved)**: Overwriting concurrent changes in different scenes. (Mitigated by v4.6.2 **Patch-Merge** transaction logic).
- **Schema Mismatch**: Loading an old save into a new engine version.

---

## SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: Backend
AI Influence: Forbidden
State Mutation: Yes (Authoritative Storage)
Multiplayer Risk: High

Rules:

- 🔴 NEVER modify the state schema without a migration path for existing Firestore documents.
- Always use `Partial<GameState>` for updates to minimize bandwidth and race condition risk.
