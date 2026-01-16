# Dashboard Page

The Dashboard is the central hub for users to view their active campaigns and create new ones.

## Page Information

- **Route Path**: `/dashboard`
- **File**: `app/(app)/dashboard/page.tsx`

## Components Used

- `CreateCampaignDialog`: Trigger for starting the new campaign flow.
- `Card`, `CardContent`: Layout elements for campaign items.
- `PlusCircle`, `Sword`, `Loader2`: Visual indicators (Lucide-React).

## API / Server Actions Called

- `getUserCampaigns(userId)`: Fetches the list of campaigns the user is involved in.

## Engine Interactions

- None directly. The dashboard interacts with the `Persistence System` to retrieve state but does not invoke the engine or state machine.

## Read vs Write Behavior

- **Read**: Fetches campaign metadata on load.
- **Write**: None directly (writing happens via the `CreateCampaignDialog`).

---

## SAFETY CLASSIFICATION

Status: 🟢 SAFE TO MODIFY
Authority Level: UI
AI Influence: None
State Mutation: No
Multiplayer Risk: None
