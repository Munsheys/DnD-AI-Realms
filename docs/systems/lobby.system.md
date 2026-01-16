# Lobby System

The Lobby System manages the pre-game lifecycle, where players gather, configure the campaign, and draft their characters. It acts as a "Compiler" that transforms transient draft data into the authoritative `GameState`.

## Purpose and Responsibilities

- **Player Matchmaking**: Handles joining and leaving via unique Join Codes.
- **Draft Management**: Tracks player character choices (Race, Class) before they are committed to the engine.
- **Campaign Configuration**: Allows the host to set themes, difficulty, and world generation parameters.
- **State Compilation**: Transitions the session from `LOBBY` status to `ACTIVE` game state by invoking the `Scene System` and `Entity System`.

## Files Included

- [lobbyManager.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/lobbyManager.ts) - The core logic for lobby transitions and state compilation.
- [lobbyStore.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/lobbyStore.ts) - Ephemeral in-memory storage for active lobbies.
- [lobby.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/types/lobby.ts) - Type definitions for lobby state and campaign config.

## Entry Points

- `LobbyManager.create(campaignId, hostUser, config)`: Initializes a new lobby.
- `lobbyManager.join(user)`: Adds a player to the ephemeral session.
- `lobbyManager.startGame(sessionId)`: The final compilation step that returns a `StateMachine`.

## Exit Points

- `GameState`: The result of `startGame()`, which is then persisted to the database.

## Authority Boundaries

- **Transient Authority**: During the lobby phase, the `LobbyManager` is the authority. Once `startGame` is called, authority shifts to the `Engine System`.
- **Validation Gate**: Prevents starting the game if players are not ready or if the config is invalid.

## AI Involvement Rules

- **Forbidden**: AI has no role in the lobby phase. All choices must be made by human players or the system template.

## Failure Modes

- **Bait and Switch**: A player changing their character draft after clicking "Ready." (Mitigated by `lobbyManager.updateDraft` which resets ready status).
- **Server Restart**: Since lobbies are in-memory (`LobbyStore`), a server restart will wipe all active lobbies. (Acceptable risk for prototyping; production would use Redis/Firestore).

---

## SAFETY CLASSIFICATION

Status: 🟢 SAFE TO MODIFY
Authority Level: Backend
AI Influence: Forbidden
State Mutation: Yes (Transient)
Multiplayer Risk: Medium

Rules:

- 🔴 NEVER allow the game to start if `canStart()` returns false.
- Ensure all world generation options in `lobby.config.worldGenOptions` are passed correctly to `generateSceneGraph`.
