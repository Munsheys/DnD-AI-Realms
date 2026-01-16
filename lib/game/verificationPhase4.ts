import { GameState } from "@/lib/types/game";
import { WorldEntity } from "@/lib/types/entity";
import { saveGame, loadGame, SaveSlotId } from "@/lib/db/saveManager";
import * as GameDB from "@/lib/db/games";

export interface TestResult {
  id: string;
  name: string;
  expected: string;
  observed: string;
  success: boolean;
}

const TEST_CAMPAIGN_ID = "verif-p4-persist";

function createPhase4MockState(): GameState {
  const commonStats = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
  
  const entities: Record<string, WorldEntity> = {
    "player-test": {
      id: "player-test", 
      type: "player", 
      name: "Test Hero", 
      description: "A test player character",
      createdAt: Date.now(),
      createdBy: "system",
      status: "active",
      persistence: "persistent",
      lastModified: Date.now(),
      data: { userId: "user-test", hp: 8, maxHp: 10, stats: commonStats, gold: 50 } as any
    },
    "enemy-defeated": {
      id: "enemy-defeated", 
      type: "enemy", 
      name: "Slain Goblin", 
      description: "A defeated goblin",
      createdAt: Date.now(),
      createdBy: "system",
      status: "destroyed",
      persistence: "scene-local",
      lastModified: Date.now(),
      data: { hp: 0, maxHp: 5, ac: 12, stats: commonStats } as any
    },
    "loc-current": {
      id: "loc-current", 
      type: "location", 
      name: "Dangerous Cavern", 
      description: "A dark and dangerous cavern",
      createdAt: Date.now(),
      createdBy: "system",
      status: "active",
      persistence: "persistent",
      lastModified: Date.now(),
      data: {
        areaId: "area-1",
        connectedLocationIds: ["loc-next"],
        dangerLevel: 0.75,
        startingDangerLevel: 0.3,
        turnCounter: 5,
        goal: { description: "Survive", status: "COMPLETED", requiredByEngine: true }
      } as any
    },
    "loc-next": {
      id: "loc-next", 
      type: "location", 
      name: "Safe Haven", 
      description: "A safe resting place",
      createdAt: Date.now(),
      createdBy: "system",
      status: "active",
      persistence: "persistent",
      lastModified: Date.now(),
      data: {
        areaId: "area-1",
        connectedLocationIds: ["loc-current"],
        dangerLevel: 0.1,
        startingDangerLevel: 0.1,
        turnCounter: 0,
        goal: { description: "Rest", status: "PENDING", requiredByEngine: false }
      } as any
    }
  };

  return {
    campaignId: TEST_CAMPAIGN_ID,
    sessionId: "sess-p4",
    phase: "PLAYER_INPUT",
    phaseType: "PRIORITY",
    turnOrder: ["player-test"],
    scene: { location: "loc-current", description: "A tense moment" },
    playerPositions: { "user-test": "loc-current" },
    entities,
    activeCombats: {},
    pendingActions: {},
    pendingRolls: [],
    campaignSeed: { 
      theme: "Persistence Test", 
      worldTension: 0.6, 
      pvpEnabled: false, 
      worldEvents: ["First save occurred.", "Combat was resolved."], 
      questFlags: { defeated_goblin: true },
      majorNPCs: []
    },
    worldFlags: {},
    memories: [],
    narrativeAnchors: [],
    turnCount: 0,
    timeOfDay: "Morning",
    sceneLocks: {}
  };
}

function createPausedState(): GameState {
  const state = createPhase4MockState();
  state.phase = "PAUSED";
  return state;
}

function generateStateChecksum(state: GameState): string {
  // Simple checksum: stringify critical fields
  const critical = {
    phase: state.phase,
    turnOrder: state.turnOrder,
    playerPositions: state.playerPositions,
    entityCount: Object.keys(state.entities).length,
    entityStatuses: Object.values(state.entities).map(e => `${e.id}:${e.status}`).sort(),
    dangerLevels: Object.values(state.entities)
      .filter(e => e.type === "location")
      .map(e => `${e.id}:${(e.data as any).dangerLevel}`)
      .sort(),
    worldEventsCount: state.campaignSeed.worldEvents.length
  };
  return JSON.stringify(critical);
}

export async function runVerificationPhase4(): Promise<TestResult[]> {
  const results: TestResult[] = [];

  // MOCK DB
  const mockDb: Record<string, any> = {};
  
  // Games Mock
  const { gamesDeps } = await import("@/lib/db/games");
  const originalGamesDoc = gamesDeps.doc;
  const originalGamesSet = gamesDeps.setDoc;
  const originalGamesGet = gamesDeps.getDoc;
  
  gamesDeps.doc = ((_db: any, coll: string, id: string) => `${coll}/${id}`) as any;
  gamesDeps.setDoc = (async (ref: any, data: any) => { mockDb[ref] = data; }) as any;
  gamesDeps.getDoc = (async (ref: any) => ({
    exists: () => !!mockDb[ref],
    data: () => mockDb[ref]
  })) as any;

  // SaveManager Mock
  const { saveManagerDeps } = await import("@/lib/db/saveManager");
  const originalSaveDoc = saveManagerDeps.doc;
  const originalSaveSet = saveManagerDeps.setDoc;
  const originalSaveGet = saveManagerDeps.getDoc;

  saveManagerDeps.doc = ((_db: any, coll: string, id: string) => `${coll}/${id}`) as any;
  saveManagerDeps.setDoc = (async (ref: any, data: any) => { mockDb[ref] = data; }) as any;
  saveManagerDeps.getDoc = (async (ref: any) => ({
    exists: () => !!mockDb[ref],
    data: () => mockDb[ref]
  })) as any;

  // Test 4.1: Save → Reload → State Integrity
  const originalState = createPhase4MockState();
  const originalChecksum = generateStateChecksum(originalState);
  
  await GameDB.createGame(originalState);
  const reloadedState = await GameDB.getGame(TEST_CAMPAIGN_ID);
  const reloadedChecksum = reloadedState ? generateStateChecksum(reloadedState) : "NULL";
  
  results.push({
    id: "4.1",
    name: "Live State Save → Reload",
    expected: "Checksums match exactly",
    observed: originalChecksum === reloadedChecksum ? "Checksums match" : "Mismatch",
    success: originalChecksum === reloadedChecksum && reloadedState !== null
  });

  // Test 4.2: Destroyed Entities Persist
  const destroyedEntity = reloadedState?.entities["enemy-defeated"];
  const success42 = destroyedEntity?.status === "destroyed" && destroyedEntity.name === "Slain Goblin";
  results.push({
    id: "4.2",
    name: "Destroyed Entities Persist",
    expected: "status: 'destroyed', name preserved",
    observed: `status: ${destroyedEntity?.status}, name: ${destroyedEntity?.name}`,
    success: success42
  });

  // Test 4.3: Danger Levels Persist
  const locCurrent = reloadedState?.entities["loc-current"];
  const danger = (locCurrent?.data as any)?.dangerLevel;
  const startingDanger = (locCurrent?.data as any)?.startingDangerLevel;
  const success43 = danger === 0.75 && startingDanger === 0.3;
  results.push({
    id: "4.3",
    name: "Danger Levels Persist (Mid-Danger Reload)",
    expected: "dangerLevel: 0.75, startingDangerLevel: 0.3",
    observed: `dangerLevel: ${danger}, startingDangerLevel: ${startingDanger}`,
    success: success43
  });

  // Test 4.4: Save Slot System (Autosave)
  await saveGame(TEST_CAMPAIGN_ID, "autosave_scene", originalState, "Test autosave");
  const loadedFromSlot = await loadGame(TEST_CAMPAIGN_ID, "autosave_scene");
  const slotChecksum = loadedFromSlot ? generateStateChecksum(loadedFromSlot) : "NULL";
  results.push({
    id: "4.4",
    name: "Save Slot System (Autosave)",
    expected: "Slot save → load matches original",
    observed: originalChecksum === slotChecksum ? "Checksums match" : "Mismatch",
    success: originalChecksum === slotChecksum
  });

  // Test 4.5: Paused Campaign Persists Pause State
  const pausedState = createPausedState();
  await GameDB.createGame(pausedState);
  const reloadedPaused = await GameDB.getGame(TEST_CAMPAIGN_ID);
  const success45 = reloadedPaused?.phase === "PAUSED";
  results.push({
    id: "4.5",
    name: "Paused Campaign Persists Pause State",
    expected: "phase: 'PAUSED' after reload",
    observed: `phase: ${reloadedPaused?.phase}`,
    success: success45
  });

  // Test 4.6: Multiplayer Split-Scene Positions Persist
  if (reloadedState) {
    const positions = reloadedState.playerPositions;
    const success46 = positions["user-test"] === "loc-current";
    results.push({
      id: "4.6",
      name: "Multiplayer Positions Persist",
      expected: "user-test in loc-current",
      observed: `user-test in ${positions["user-test"]}`,
      success: success46
    });
  } else {
    results.push({
      id: "4.6",
      name: "Multiplayer Positions Persist",
      expected: "user-test in loc-current",
      observed: "State was null",
      success: false
    });
  }

  // Test 4.7: No AI-Triggered Mutation on Load
  // Verify that loading a state does NOT trigger any signal application or narration
  // We test this by ensuring the phase remains unchanged and no new worldEvents are added
  const originalWorldEvents = originalState.campaignSeed.worldEvents.length;
  const reloadedWorldEvents = reloadedState?.campaignSeed.worldEvents.length || 0;
  const phaseUnchanged = reloadedState?.phase === originalState.phase;
  const eventsUnchanged = reloadedWorldEvents === originalWorldEvents;
  
  results.push({
    id: "4.7",
    name: "No AI Mutation on Load",
    expected: "Phase and worldEvents unchanged by load",
    observed: `Phase: ${phaseUnchanged ? "Unchanged" : "Changed"}, Events: ${eventsUnchanged ? "Unchanged" : "Changed"}`,
    success: phaseUnchanged && eventsUnchanged
  });

  // RESTORE ORIGINAL DEPS
  gamesDeps.doc = originalGamesDoc;
  gamesDeps.setDoc = originalGamesSet;
  gamesDeps.getDoc = originalGamesGet;

  saveManagerDeps.doc = originalSaveDoc;
  saveManagerDeps.setDoc = originalSaveSet;
  saveManagerDeps.getDoc = originalSaveGet;

  return results;
}
