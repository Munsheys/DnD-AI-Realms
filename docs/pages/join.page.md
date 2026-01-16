# Join Page

The Join Page is a simple gateway for players invited to a campaign via a direct link.

## Page Information

- **Route Path**: `/campaign/[id]/join`
- **File**: `app/(app)/campaign/[id]/join/page.tsx`

## Components Used

- Standard HTML button for "Accept Invitation".

## API / Server Actions Called

- None (currently a placeholder/mock in the provided file).

## Engine Interactions

- None.

## Read vs Write Behavior

- **Read**: Displays the `campaignId` from the URL.
- **Write**: Intended to invoke the `joinLobbyAction` upon acceptance.

---

## SAFETY CLASSIFICATION

Status: 🟢 SAFE TO MODIFY
Authority Level: UI
AI Influence: None
State Mutation: Yes (Lobby Membership)
Multiplayer Risk: None
