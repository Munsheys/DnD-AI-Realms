# Play Page (Game Session)

The Play Page is the primary interface for playing the game. it orchestrates the interaction between the player, the game engine, and the AI narrator.

## Page Information

- **Route Path**: `/campaign/[id]/play`
- **File**: `app/(app)/campaign/[id]/play/page.tsx`

## Components Used

- `PhaseDisplay`: Shows the current phase (Narration, Input, Combat).
- `NarrativeDisplay`: The chat-like interface for game story and system messages.
- `PlayerHud`: The sidebar displaying the player's character sheet, health, and equipment.
- `ActionPanel`: The input area for typing or selecting actions.
- `BottomMapPanel`: A tactical overlay for viewing the world graph and initiating travel.
- `DiceRoller`: Visual interface for resolving pending rolls.

## API / Server Actions Called

- `getGameStateAction(campaignId)`: Polls for the authoritative game state every 3s.
- `travelToSceneAction(campaignId, nodeId)`: Engine call to move the player between scenes.
- `/api/chat`: The main conduit for player intent. It sends the player's message to the `AI Narration System` for evaluation and response.

## Engine Interactions

- **Phase Management**: Reacts to phase changes (e.g., locking input during `NARRATION` or `INTENT_EVALUATION`).
- **Entity View**: Converts raw `WorldEntity` data into UI-friendly `Character` and `Item` objects using `entityToCharacter`.
- **State Reconciliation**: Refreshes the state immediately after an AI action completes to ensure the UI reflects engine-applied changes.

## Read vs Write Behavior

- **Read**: Continuous polling of the `GameState`.
- **Write**: Dispatching player intent to the AI system and engine commands to the Scene system.

---

## SAFETY CLASSIFICATION

Status: 🔴 DO NOT TOUCH (Complex Orchestration)
Authority Level: UI / Engine Bridge
AI Influence: High (Rendering Output)
State Mutation: Yes (Indirectly via API)
Multiplayer Risk: High

Rules:

- 🔴 NEVER disable polling during active gameplay; it is required for multiplayer synchronization.
- 🔴 Ensure `isProcessing` is correctly toggled to prevent duplicate action submission.
- All engine-level errors (e.g., from `travelToSceneAction`) must be surfaced to the user via alerts or UI banners.
