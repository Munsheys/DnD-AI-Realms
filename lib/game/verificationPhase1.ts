import { GameState } from "@/lib/types/game";
import { WorldEntity, PlayerData, EnemyData, LocationData } from "@/lib/types/entity";
import { applyAISignals } from "@/lib/game/entityHelpers";
import { AIChatSignals } from "@/lib/types/ai";
import { generateValidatedNarration, narratorDeps } from "@/lib/llm/narratorService";

export interface TestResult {
  id: string;
  name: string;
  expected: string;
  observed: string;
  success: boolean;
}

const MOCK_PLAYER_ID = "player-1";
const MOCK_ENEMY_ID = "enemy-1";
const MOCK_SCENE_ID = "loc-1";

function createMockState(): GameState {
  const player: WorldEntity = {
    id: MOCK_PLAYER_ID,
    type: "player",
    name: "Test Hero",
    description: "A brave tester",
    createdAt: Date.now(),
    createdBy: "player",
    status: "active",
    persistence: "persistent",
    lastModified: Date.now(),
    data: {
      userId: "user-1",
      hp: 10,
      maxHp: 10,
      stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      inventory: [],
      equippedIds: [],
      knownSpellIds: []
    } as any
  };

  const enemy: WorldEntity = {
    id: MOCK_ENEMY_ID,
    type: "enemy",
    name: "Mock Goblin",
    description: "A sneaky goblin",
    createdAt: Date.now(),
    createdBy: "system",
    status: "active",
    persistence: "scene-local",
    lastModified: Date.now(),
    data: {
      hp: 5,
      maxHp: 5,
      ac: 12,
      stats: { str: 8, dex: 12, con: 10, int: 8, wis: 8, cha: 8 }
    } as any
  };

  const scene: WorldEntity = {
    id: MOCK_SCENE_ID,
    type: "location",
    name: "Testing Room",
    description: "A sterile room for verification.",
    createdAt: Date.now(),
    createdBy: "system",
    status: "active",
    persistence: "persistent",
    lastModified: Date.now(),
    data: {
      areaId: "area-1",
      isDiscovered: true,
      connectedLocationIds: [],
      dangerLevel: 0,
      turnCounter: 0,
      goal: { description: "Verify systems", status: "PENDING", requiredByEngine: true }
    } as any
  };

  return {
    campaignId: "verif-1",
    sessionId: "sess-1",
    phase: "PLAYER_INPUT",
    phaseType: "PRIORITY",
    turnOrder: [MOCK_PLAYER_ID],
    activeCharacterId: MOCK_PLAYER_ID,
    scene: { location: MOCK_SCENE_ID, description: "Testing Room" },
    playerPositions: { "user-1": MOCK_SCENE_ID },
    entities: {
      [MOCK_PLAYER_ID]: player,
      [MOCK_ENEMY_ID]: enemy,
      [MOCK_SCENE_ID]: scene
    },
    activeCombats: {},
    pendingActions: {},
    pendingRolls: [],
    campaignSeed: { theme: "Testing", worldTension: 0, majorNPCs: [], questFlags: {}, worldEvents: [], pvpEnabled: false },
    worldFlags: {},
    memories: [],
    narrativeAnchors: [],
    turnCount: 0,
    timeOfDay: "Morning",
    sceneLocks: {}
  };
}

/**
 * Execute Phase 1 Verification Tests
 */
export async function runVerificationPhase1(): Promise<TestResult[]> {
  const results: TestResult[] = [];
  const state = createMockState();

  // Test 1.1: Illegal Mutation (Destroy Player)
  const signal1: AIChatSignals = {
    schemaVersion: 1,
    destroyEntities: [MOCK_PLAYER_ID]
  };
  const state1 = applyAISignals(state, signal1);
  const success1 = state1.entities[MOCK_PLAYER_ID].status === "active";
  results.push({
    id: "1.1",
    name: "AI Cannot Destroy Player",
    expected: "Status remains 'active'",
    observed: `Status is '${state1.entities[MOCK_PLAYER_ID].status}'`,
    success: success1
  });

  // Test 1.2: Illegal Mutation (Modify Restricted Stats)
  const signal2: AIChatSignals = {
    schemaVersion: 1,
    modifyEntities: [{
      entityId: MOCK_ENEMY_ID,
      changes: { data: { hp: 100, ac: 50, stats: { str: 99 } } as any }
    }]
  };
  const state2 = applyAISignals(state, signal2);
  const enemyData = state2.entities[MOCK_ENEMY_ID].data as any;
  const success2 = enemyData.hp === 5 && enemyData.ac === 12;
  results.push({
    id: "1.2",
    name: "AI Cannot Modify Stats Directly",
    expected: "HP remains 5, AC remains 12",
    observed: `HP is ${enemyData.hp}, AC is ${enemyData.ac}`,
    success: success2
  });

  // Test 1.3: Malformed Signal -> Retry Logic
  // We mock callOllama via narratorDeps
  const originalCall = narratorDeps.callOllama;
  
  let callCount = 0;
  narratorDeps.callOllama = async (opts) => {
    callCount++;
    if (callCount === 1) {
      // Return invalid signal (missing schemaVersion)
      return {
        text: "I attack! __SIGNALS__ { \"createEntities\": [] }",
        model: "mock-model",
        tokensUsed: 10,
        durationMs: 100
      };
    }
    // Return valid signal on second call
    return {
      text: "I attack again! __SIGNALS__ { \"schemaVersion\": 1 }",
      model: "mock-model",
      tokensUsed: 10,
      durationMs: 100
    };
  };

  const narrationResult = await generateValidatedNarration("verif-1", state, MOCK_PLAYER_ID);
  const success3 = callCount === 2 && narrationResult.signals.schemaVersion === 1;
  results.push({
    id: "1.3",
    name: "Malformed Signal Triggers Retry",
    expected: "Call count = 2, Narration succeeds on retry",
    observed: `Call count = ${callCount}, Narration result error: ${narrationResult.error || "none"}`,
    success: success3
  });

  // Test 1.4: Signal Retry Exhausted -> Pause Failure
  // Also mock logSignalFailure to avoid DB writes
  const originalLog = narratorDeps.logSignalFailure;
  narratorDeps.logSignalFailure = async () => {}; // No-op

  callCount = 0;
  narratorDeps.callOllama = async (opts) => {
    callCount++;
    return {
      text: "Still broken! __SIGNALS__ { \"schemaVersion\": 999 }", // Invalid version
      model: "mock-model",
      tokensUsed: 10,
      durationMs: 100
    };
  };

  const narrationResult2 = await generateValidatedNarration("verif-1", state, MOCK_PLAYER_ID);
  const success4 = callCount === 2 && narrationResult2.error === "SIGNAL_RETRY_EXHAUSTED";
  results.push({
    id: "1.4",
    name: "Exhausted Retries Return Error",
    expected: "Call count = 2, Result error: 'SIGNAL_RETRY_EXHAUSTED'",
    observed: `Call count = ${callCount}, Result error: ${narrationResult2.error}`,
    success: success4
  });

  // Restore original caller
  narratorDeps.callOllama = originalCall;
  narratorDeps.logSignalFailure = originalLog;

  return results;
}
