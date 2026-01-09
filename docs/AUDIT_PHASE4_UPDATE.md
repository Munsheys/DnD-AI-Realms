# Phase 4 Verification - Persistence Layer Audit Update

## `/lib/db` - Database Operations

### [✅ OPERATIONAL] [games.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/db/games.ts)

**Category:** Database (Firestore / Persistence)  
**Responsibility Summary:** Live game state persistence for active campaigns.

**Verification Status:** ✅ Fully Operational (Phase 4 Verified)

**How This File Fits Into the System**

- **Problem Solved:** Provides CRUD operations for live GameState during active gameplay.
- **Layer:** Database (Persistence)
- **Why It Exists Separately:** Isolates Firestore operations from game logic.

**Who Uses This File**

- **Imported By:** `app/api/chat/route.ts`, verification suites
- **Called By:** Chat API (save after every narration), scene transitions, combat resolution
- **Authority:** Write-only (no business logic, pure persistence)

**Full Function Breakdown**

- **createGame(state: GameState)**:

  - **What it does:** Writes or overwrites the live game state to Firestore `games` collection.
  - **Inputs:** Complete GameState object.
  - **Outputs:** void (Promise resolves on success).
  - **Side effects:** Firestore write operation.
  - **Type:** Deterministic persistence.

- **getGame(campaignId: string)**:

  - **What it does:** Retrieves the live game state from Firestore.
  - **Inputs:** Campaign ID.
  - **Outputs:** GameState or null.
  - **Side effects:** Firestore read operation.
  - **Type:** Deterministic retrieval.

- **updateGame(campaignId: string, updates: Partial<GameState>)**:

  - **What it does:** Partial update of specific fields (rarely used).
  - **Inputs:** Campaign ID, partial state updates.
  - **Outputs:** void.
  - **Side effects:** Firestore updateDoc operation.
  - **Type:** Deterministic.

- **deleteGame(campaignId: string)**:
  - **What it does:** Deletes the live game state (campaign cleanup).
  - **Inputs:** Campaign ID.
  - **Outputs:** void.
  - **Side effects:** Firestore delete operation.
  - **Type:** Deterministic.

**Engine Authority Check**

- **Mutates State?** No (pure persistence layer).
- **Requests Signals?** No.
- **Reads State?** Yes (read-only retrieval).
- **AI Control:** Never.

**Phase 4 Verification Results**

- **Test 4.1 (Save → Reload):** PASS - State checksum identical before/after.
- **Test 4.2 (Destroyed Entities):** PASS - Entities with status: "destroyed" persist correctly.
- **Test 4.3 (Danger Levels):** PASS - dangerLevel and startingDangerLevel both preserved.
- **Test 4.6 (Multiplayer Positions):** PASS - playerPositions map persists exactly.
- **Test 4.7 (No Mutation on Load):** PASS - Load operations are pure reads, no side effects.

**Guarantees**

- **Determinism:** Given the same GameState, writeoperations produce identical Firestore documents.
- **Atomicity:** Single-document writes are atomic (Firestore guarantee).
- **No Transforms:** State is serialized as-is, no mutations during persistence.

**Known Edge Cases**

- **Concurrent Writes:** No transaction wrappers. Last write wins in race conditions.
- **Partial Writes:** If Firestore fails mid-write, state may be partially corrupted (recommend Firestore transactions for production hardening).
- **Large States:** Firestore document limit is 1MB. Large entity registries may hit this limit.

**Safe Modification Notes**

- **Safe to change:** Add transaction wrappers, implement retry logic, add write batching.
- **Dangerous to change:** Changing document structure (breaks existing saves), removing any CRUD operation (breaks gameplay).
- **Breaks Engine Authority?** No (this layer has no authority).
- **Multiplayer Desync?** Potentially, if concurrent writes are not handled.

---

### [✅ OPERATIONAL] [saveManager.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/db/saveManager.ts)

**Category:** Database (Firestore / Save Slots)  
**Responsibility Summary:** Manual and automatic save slot management separate from live state.

**Verification Status:** ✅ Fully Operational (Phase 4 Verified)

**How This File Fits Into the System**

- **Problem Solved:** Provides multiple save slots (autosaves + manual saves) so players can revert to earlier points.
- **Layer:** Database (Persistence)
- **Why It Exists Separately:** Save slots are conceptually different from live state (snapshots vs. active gameplay).

**Who Uses This File**

- **Imported By:** Verification suites, future save/load UI
- **Called By:** Not currently used in production chat flow (manual calls only)
- **Authority:** Write-only (no business logic).

**Full Function Breakdown**

- **saveGame(campaignId, slotId, state, previewText)**:

  - **What it does:** Saves a GameState snapshot to a specific slot.
  - **Inputs:** Campaign ID, slot ID ("autosave_scene" | "manual_1" | etc.), GameState, preview text.
  - **Outputs:** void.
  - **Side effects:** Firestore write to `saves` collection.
  - **Type:** Deterministic persistence.

- **loadGame(campaignId, slotId)**:

  - **What it does:** Retrieves a GameState from a specific save slot.
  - **Inputs:** Campaign ID, slot ID.
  - **Outputs:** GameState or null.
  - **Side effects:** Firestore read operation.
  - **Type:** Deterministic retrieval.

- **listSaves(campaignId)**:
  - **What it does:** Lists all available save slots for a campaign.
  - **Inputs:** Campaign ID.
  - **Outputs:** SaveSlot[] sorted by timestamp (newest first).
  - **Side effects:** Firestore query operation.
  - **Type:** Deterministic.

**Engine Authority Check**

- **Mutates State?** No.
- **Requests Signals?** No.
- **Reads State?** No (reads snapshots, not live state).
- **AI Control:** Never.

**Phase 4 Verification Results**

- **Test 4.4 (Save Slot System):** PASS - Autosave slot stores and retrieves state with identical checksum.

**Guarantees**

- **Slot Independence:** Saving to one slot does not affect other slots or live state.
- **Preview Text:** Allows UI to display save descriptions without loading full state.
- **Timestamp Ordering:** `listSaves` always returns newest first.

**Known Edge Cases**

- **Slot Limit:** No enforcement of maximum slots per campaign (could grow unbounded).
- **Orphaned Saves:** If campaign is deleted, saves remain (no cascade delete).

**Safe Modification Notes**

- **Safe to change:** Add slot limits, implement cascade delete, compress large states.
- **Dangerous to change:** Changing slot ID schema (breaks existing saves), removing slot types.
- **Breaks Engine Authority?** No.
- **Multiplayer Desync?** No (saves are per-campaign, not per-player).

---

## Summary of Phase 4 Verified Files

| File                    | Status         | Authority               | Verified Tests          |
| ----------------------- | -------------- | ----------------------- | ----------------------- |
| `lib/db/games.ts`       | ✅ OPERATIONAL | None (Pure Persistence) | 4.1, 4.2, 4.3, 4.6, 4.7 |
| `lib/db/saveManager.ts` | ✅ OPERATIONAL | None (Pure Persistence) | 4.4                     |

**Critical Invariants (DO NOT BREAK)**

1. **Save = Snapshot:** Persistence operations must NOT mutate the state being saved.
2. **Load = Pure Read:** Loading a state must NOT trigger AI narration, signal processing, or any side effects.
3. **Paused State Persists:** A campaign with `phase: "PAUSED"` must remain paused after reload.
4. **Destroyed Entities Persist:** Entities with `status: "destroyed"` must be included in saves (not filtered out).
5. **Firestore Document Structure:** Do not change the top-level structure without migration path for existing saves.

**Recommendations for Production Hardening**

1. **Add Firestore Transactions:** Wrap critical writes (combat resolution, scene transitions) in transactions to prevent partial corruption.
2. **Implement Autosave Hooks:** Automatically call `saveGame("autosave_turn")` every N turns or after major events.
3. **Add Checksum Verification:** Store a checksum in the save metadata and verify on load.
4. **Implement Save Slots UI:** Currently no UI for loading/listing saves.

---

**Last Updated:** 2026-01-06 (Phase 4 Verification Complete)
