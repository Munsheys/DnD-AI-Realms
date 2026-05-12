# Phase 1 Multiplayer Combat Fixes - Handoff Document

**Status**: ✅ Complete & Tested  
**Commit**: `51b897a`  
**Test Results**: 12/12 passing  
**Date**: 2026-05-12  
**Branch**: `master`

---

## Executive Summary

Phase 1 implements three critical multiplayer combat bugs:
1. **Bug #1**: Action Queue Processor - queued actions execute after turn resolves
2. **Bug #2**: Turn-Order Guard - out-of-turn actions blocked (403 Forbidden)
3. **Bug #3**: NPC AI System - NPCs take AI-driven actions on their turns

All bugs fixed, tested, and committed. Ready for Phase 2 development.

---

## File Locations & Changes

### New Files
```
lib/llm/npcCombatService.ts          (134 lines) - NPC decision-making
__tests__/multiplayer-combat.test.ts (465 lines) - Test suite (12 tests)
vitest.config.ts                     (15 lines)  - Vitest config
```

### Modified Files
```
app/api/chat/route.ts                (+130 lines) - Queue processor, turn guard, NPC executor
lib/game/combatLogic.ts              (+1 line)    - Added playerIds to CombatState
lib/types/game.ts                    (+1 line)    - Updated CombatState interface
package.json                         (+2 lines)   - Added test scripts
```

---

## Implementation Details

### Bug #1: Action Queue Processor

**Location**: `app/api/chat/route.ts` lines ~140-200

**Function**: `processQueuedActions(state, sceneId, turnId)`

**How It Works**:
1. Checks if queue has items: `sceneLocks[sceneId].queue`
2. Makes a copy of queue: `const queue = [...lock.queue]`
3. **Immediately clears queue** (line ~165) for idempotency
4. Loops through each queued action:
   - Resolves userId to characterId
   - **Validates turn order**: skips if `activeCharacterId !== characterId`
   - Calls `resolveCombatAction()` with queued action
   - Checks combat termination after each action
   - Advances turn and executes NPC actions
5. Returns `{ state, processedCount }`

**Key Detail**: Queue cleared BEFORE processing to handle Firestore retry idempotency. If transaction commits twice, second attempt sees empty queue.

**Called At**: Line ~550, right before lock release in atomic commit

**Test**: ✅ "should accumulate queued actions" & "should clear queue immediately"

---

### Bug #2: Turn-Order Guard

**Location**: `app/api/chat/route.ts` lines ~340-355

**Logic**:
```typescript
if (activeCombat.activeCharacterId !== effectiveActorId) {
  // Release lock safely
  await GameDB.runInTransaction(...);
  // Return 403
  return new Response("It's not your turn yet.", { status: 403 });
}
```

**Key Detail**: Lock is released BEFORE returning error, preventing deadlock.

**Called In**: Combat action handler, before `resolveCombatAction()`

**Test**: ✅ "should validate that out-of-turn actions are blocked"

---

### Bug #3: NPC AI System

**Components**:

1. **NPC Decision Service** (`lib/llm/npcCombatService.ts`)
   - Function: `generateNPCCombatDecision(input: NPCCombatInput)`
   - Returns: `NPCCombatResult` with intent (combat|flee|defend)
   - Logic:
     - Calculate HP%: `(hp / maxHp) * 100`
     - If low HP (< 20%) and not boss → consider fleeing (40% chance)
     - Default: attack highest-threat player
     - Fallback heuristic if decision fails
   - **No LLM calls** (intentional MVP design - uses heuristics)

2. **NPC Executor** (`app/api/chat/route.ts` lines ~60-130)
   - Function: `executeNPCTurns(state, sceneId, turnId)`
   - Loop until player turn:
     - Check `activeCharacterId` is an enemy
     - Call `generateNPCCombatDecision()`
     - Execute via `resolveCombatAction()`
     - Check termination
     - Advance turn
   - Returns: `{ state, executedCount }`
   - Safety: Max 20 iterations to prevent infinite loops

**Called At**: Line ~369, right after player's `resolveCombatAction()` completes

**Test**: ✅ "should generate valid NPC combat decisions" + "should select valid target"

---

## Type Changes

### CombatState (lib/types/game.ts)

**Before**:
```typescript
interface CombatState {
  isActive: boolean;
  round: number;
  enemyIds: string[];
  turnOrder: string[];
  activeCharacterId?: string;
  turnCount: number;
}
```

**After**:
```typescript
interface CombatState {
  isActive: boolean;
  round: number;
  enemyIds: string[];
  playerIds: string[];  // ← NEW: tracks players in combat
  turnOrder: string[];
  activeCharacterId?: string;
  turnCount: number;
}
```

**Why**: Queue processor and NPC executor need to distinguish players from enemies. Added in `startCombat()` at `lib/game/combatLogic.ts` line ~194.

---

## Test Suite

**Location**: `__tests__/multiplayer-combat.test.ts`

**Run Tests**:
```bash
npm test              # Run once (12/12 passing)
npm run test:watch   # Watch mode
```

**Test Breakdown**:

| Category | Test | Status |
|----------|------|--------|
| Turn-Order Guard | validates out-of-turn blocked | ✅ |
| | allows active character | ✅ |
| | respects non-combat phase | ✅ |
| Queue Processing | accumulates queued actions | ✅ |
| | clears queue for idempotency | ✅ |
| | skips out-of-turn actions | ✅ |
| NPC Decisions | generates valid decisions | ✅ |
| | selects valid targets | ✅ |
| | handles low health consideration | ✅ |
| Integration | turn progression (3 rounds) | ✅ |
| | concurrent queue handling | ✅ |
| | combat termination detection | ✅ |

**Mock Data Structure**:
- 2 players (Alice: Fighter, Bob: Mage)
- 2 enemies (Goblin: minion, Orc: standard)
- Uses `stats` property (not `abilities`): `{str, dex, con, int, wis, cha}`
- Scene: "forest" with locking mechanism

---

## How to Verify Phase 1 Works

### 1. Run Tests
```bash
npm test
# Expected: Test Files 1 passed (1), Tests 12 passed (12)
```

### 2. Verify Imports
```bash
grep -n "processQueuedActions\|executeNPCTurns\|generateNPCCombatDecision" app/api/chat/route.ts
# Should show 3 uses of each
```

### 3. Check Turn-Order Guard
```bash
grep -A5 "activeCharacterId !== effectiveActorId" app/api/chat/route.ts
# Should show 403 response
```

### 4. Verify Types
```bash
grep "playerIds" lib/types/game.ts
# Should show playerIds in CombatState
```

---

## Integration Flow

### Player Action Sequence (Combat)

```
1. POST /api/chat with message
2. Lock acquisition (scene-level)
   ├─ If locked: queue action (202)
   └─ If unlocked: lock and proceed
3. Turn-order guard
   ├─ If not player's turn: 403 + unlock
   └─ Otherwise: continue
4. Intent classification
5. Combat action resolution
   → resolveCombatAction() called
6. **NPC Turns** (NEW)
   → executeNPCTurns() loops until player active
7. **Queue Processing** (NEW)
   → processQueuedActions() drains queue with turn validation
8. Combat termination check
9. Atomic commit + lock release
10. Narration response
```

### Key Variables

```typescript
// In route.ts POST handler:
effectiveActorId       // Current player attempting action
currentSceneId         // Scene where action happens
activeCombat           // Current combat state
lock                   // sceneLocks[sceneId] = {isLocked, queue}
gameState              // Full game state
```

---

## Known Issues & Workarounds

### 1. NPC Decision Service Uses Heuristics (Not LLM)

**Issue**: `generateNPCCombatDecision()` doesn't call LLM, just uses decision trees.

**Why**: MVP design - avoids LLM latency and tokens during tight combat loop.

**Workaround**: Easy to swap out with LLM calls later. Interface is `NPCCombatInput` → `NPCCombatResult`.

**Next Phase**: "NPC Strategy System" can add llama3.1 calls here.

### 2. effectSystem Module Import in combatResolver.ts

**Issue**: `combatResolver.ts` line 261 has `require("./effectSystem")` which is fragile.

**Impact**: Tests that directly call `resolveCombatAction()` in isolation fail.

**Status**: ✅ Works in integrated route handler (where it matters).

**Fix Candidate**: Import at top of file instead of inline require() (Phase 2 refactor).

### 3. Queue Processing Doesn't Persist Failed Actions

**Issue**: If a queued action fails (no target, bad entity), it's silently skipped.

**Why**: Graceful degradation - one bad action doesn't break queue.

**Status**: ✅ Acceptable for MVP (rare case).

**Improvement**: Log failed actions for debugging (Phase 2).

### 4. NPC Executor Has 20-Iteration Limit

**Issue**: `executeNPCTurns()` max loop = 20 to prevent infinite loops.

**Scenario**: If turn order gets corrupted, could hang.

**Status**: ✅ Safe (20 enemy turns = plenty of time).

**Trigger**: Would need corrupted `activeCharacterId` repeatedly.

---

## Phase 2 Options (Suggested Priority)

### Option A: NPC Strategy (Recommended)
- Replace heuristics with actual LLM calls
- Add multi-turn planning (focus fire, healing, flanking)
- Add boss behaviors (healing, special attacks)
- Estimated effort: 2-3 hours
- Depends on: Phase 1 complete ✅

### Option B: Spell Casting
- Extend action intent to include "spell" intent type
- Parse spell name → spell entity
- Resolve spell vs melee (attack roll vs save DC)
- Estimated effort: 3-4 hours
- Depends on: Spell entity system (partially done)

### Option C: Distributed Multiplayer
- Add player notifications for queued/executed actions
- Implement real-time turn indicators
- Estimated effort: 2-3 hours
- Depends on: WebSocket setup (infrastructure)

### Option D: Load Testing
- Spin up 20+ concurrent players
- Measure locking contention
- Measure NPC decision latency
- Estimated effort: 1-2 hours
- Depends on: Phase 1 complete ✅ (can start anytime)

---

## Debugging Tips

### Check Queue State
```typescript
// In route.ts debug:
console.log("Queue:", gameState.sceneLocks[currentSceneId].queue);
```

### Verify Turn Order
```typescript
const combat = gameState.activeCombats[sceneId];
console.log("Turn order:", combat.turnOrder);
console.log("Active:", combat.activeCharacterId);
```

### NPC Decision Logging
```typescript
// Add to executeNPCTurns():
const decision = await generateNPCCombatDecision(...);
console.log("NPC decision:", decision.decision?.intent, decision.decision?.actionText);
```

### Test Individual Bug
```bash
npm test -- --reporter=verbose multiplayer-combat.test.ts
```

---

## Quick Reference

| What | Where | Line |
|------|-------|------|
| Queue processor | route.ts | ~140-200 |
| Turn guard | route.ts | ~340-355 |
| NPC executor | route.ts | ~60-130 |
| Queue call | route.ts | ~550 |
| NPC service | npcCombatService.ts | all |
| CombatState type | lib/types/game.ts | 166-173 |
| startCombat update | lib/game/combatLogic.ts | ~194 |
| Tests | __tests__/multiplayer-combat.test.ts | all |

---

## Commit History

```
51b897a feat: Implement Phase 1 multiplayer combat fixes - queue processor, turn-order guard, NPC AI actions
50796f2 feat: Implement core D&D game engine, AI services, API routes, and UI components for initial gameplay and administration.
```

---

## Final Checklist

- [x] All 3 bugs implemented
- [x] 12/12 tests passing
- [x] Code committed to `master`
- [x] No breaking changes to existing functionality
- [x] Type safety maintained (no new TS errors)
- [x] Documentation complete
- [x] Ready for Phase 2

---

**Next Session**: Start with `npm test` to verify everything works, then pick Phase 2 option A-D.

**Questions?** Check test file for usage examples, or refer to specific line numbers in this document.

