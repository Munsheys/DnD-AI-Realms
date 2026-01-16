# Lobby Page

The Lobby Page is where players prepare for a campaign. It allows for configuration of campaign settings and drafting of characters.

## Page Information

- **Route Path**: `/campaign/[id]/lobby`
- **File**: `app/(app)/campaign/[id]/lobby/page.tsx`

## Components Used

- `CampaignConfigForm`: Interface for hosts to adjust world settings.
- `CharacterDraftCard`: Displays the status and draft of each player.
- `Button`, `Badge`, `Loader2`: UI elements.

## API / Server Actions Called

- `getLobbyStateAction(lobbyId)`: Polls for real-time lobby updates every 2s.
- `updateLobbyConfigAction(lobbyId, config)`: Saves campaign setting changes.
- `updateDraftAction(lobbyId, userId, draft)`: Updates a player's character choice.
- `toggleReadyAction(lobbyId, userId, isReady)`: Marks a player as ready/unready.
- `startGameAction(lobbyId)`: Triggers the transition to the game session.

## Engine Interactions

- **Drafting**: Direct interaction with the `Character System` and `WorldEntity` creation (via the `Lobby System`).
- **Compilation**: The `startGameAction` invokes the `LobbyManager.startGame`, which initializes the full `GameState`.

## Read vs Write Behavior

- **Read**: Continuous polling of the `LobbyState`.
- **Write**: Updating character drafts and campaign configurations. Use of **Optimistic Updates** to ensure a snappy UI.

---

## SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: UI / Backend Bridge
AI Influence: None
State Mutation: Yes (Lobby State)
Multiplayer Risk: Medium

Rules:

- 🔴 NEVER disable the "Ready" check requirement for starting a game.
- Ensure polling interval is kept at a reasonable rate (2s) to prevent DB thrashing while maintaining responsiveness.
