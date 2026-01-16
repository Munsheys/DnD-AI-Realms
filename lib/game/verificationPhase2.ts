import { GameState } from "@/lib/types/game";
import { WorldEntity, LocationData } from "@/lib/types/entity";
import { transitionToScene, processPlayerAction } from "@/lib/game/sceneManager";

export interface TestResult {
  id: string;
  name: string;
  expected: string;
  observed: string;
  success: boolean;
}

const PLAYER_A = "player-a";
const PLAYER_B = "player-b";
const USER_A = "user-a";
const USER_B = "user-b";
const LOC_1 = "loc-1";
const LOC_2 = "loc-2";
const LOC_3 = "loc-3";

function createPhase2MockState(): GameState {
  const commonStats = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
  
  const entities: Record<string, WorldEntity> = {
    [PLAYER_A]: {
      id: PLAYER_A, type: "player", name: "Player A", description: "Player A", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: { userId: USER_A, hp: 10, maxHp: 10, stats: commonStats } as any
    },
    [PLAYER_B]: {
      id: PLAYER_B, type: "player", name: "Player B", description: "Player B", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: { userId: USER_B, hp: 10, maxHp: 10, stats: commonStats } as any
    },
    [LOC_1]: {
      id: LOC_1, type: "location", name: "Starting Room", description: "Starting Room", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: {
        areaId: "area-1",
        connectedLocationIds: [LOC_2],
        dangerLevel: 0.1,
        startingDangerLevel: 0.1,
        turnCounter: 0,
        goal: { description: "Finish the first task", status: "PENDING", requiredByEngine: true }
      } as any
    },
    [LOC_2]: {
      id: LOC_2, type: "location", name: "Hallway", description: "Hallway", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: {
        areaId: "area-1",
        connectedLocationIds: [LOC_1, LOC_3],
        dangerLevel: 0.2,
        startingDangerLevel: 0.2,
        turnCounter: 0,
        goal: { description: "Walk through", status: "PENDING", requiredByEngine: false }
      } as any
    },
    [LOC_3]: {
      id: LOC_3, type: "location", name: "Deep Chamber", description: "Deep Chamber", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: {
        areaId: "area-1",
        connectedLocationIds: [LOC_2],
        dangerLevel: 0.5,
        startingDangerLevel: 0.5,
        turnCounter: 0,
        goal: { description: "Final test", status: "PENDING", requiredByEngine: true }
      } as any
    }
  };

  return {
    campaignId: "verif-p2",
    sessionId: "sess-p2",
    phase: "PLAYER_INPUT",
    phaseType: "PRIORITY",
    turnOrder: [PLAYER_A, PLAYER_B],
    scene: { location: LOC_1, description: "Start" },
    playerPositions: { [USER_A]: LOC_1, [USER_B]: LOC_1 },
    entities,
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

export async function runVerificationPhase2(): Promise<TestResult[]> {
  const results: TestResult[] = [];
  let state = createPhase2MockState();

  // Test 2.1a: Blocked Exit (Turns < 3)
  const res21a = transitionToScene(state, USER_A, LOC_2);
  results.push({
    id: "2.1a",
    name: "Exit Blocked: Turns < 3",
    expected: "Error matching 'at least 3 turns'",
    observed: res21a.error || "Success",
    success: !!res21a.error && res21a.error.includes("3 turns")
  });

  // Test 2.1b: Blocked Exit (Goal Incomplete)
  // Advance 3 turns first
  for (let i = 0; i < 3; i++) {
    const pResult = processPlayerAction(state, USER_A, "I wait.");
    state = pResult.newState;
  }
  const res21b = transitionToScene(state, USER_A, LOC_2);
  results.push({
    id: "2.1b",
    name: "Exit Blocked: Goal Incomplete",
    expected: "Error matching 'cannot leave yet'",
    observed: res21b.error || "Success",
    success: !!res21b.error && res21b.error.includes("cannot leave yet")
  });

  // Test 2.2: Valid Exit
  // Complete goal first
  state.entities[LOC_1].data = {
    ...(state.entities[LOC_1].data as any),
    goal: { ...(state.entities[LOC_1].data as any).goal, status: "COMPLETED" }
  };
  const res22 = transitionToScene(state, USER_A, LOC_2);
  results.push({
    id: "2.2",
    name: "Exit Allowed: All Conditions Met",
    expected: "Success",
    observed: res22.error || "Success",
    success: !res22.error && res22.newState.playerPositions[USER_A] === LOC_2
  });

  // Test 2.3: Danger Propagation
  const loc3Before = (state.entities[LOC_3].data as LocationData).dangerLevel;
  // Transitioning from LOC_2 to LOC_3 should increase danger in LOC_3's neighbors (LOC_2)
  // Actually, danger propagates FROM the scene being left.
  // Transition to LOC_2 happened in 2.2. state still has USER_A in LOC_1 though (wait, transitionToScene returns newState)
  state = res22.newState;
  const loc1After = (state.entities[LOC_1].data as LocationData).dangerLevel;
  const loc2After = (state.entities[LOC_2].data as LocationData).dangerLevel;
  
  results.push({
    id: "2.3",
    name: "Danger Propagated on Transition",
    expected: "Neighbor danger increased",
    observed: `LOC_2 Danger: ${loc2After}`,
    success: loc2After > 0.2 // Initial was 0.2
  });

  // Test 2.4: Multiplayer Isolation
  // Player A is at LOC_2, Player B is at LOC_1
  const posA = state.playerPositions[USER_A];
  const posB = state.playerPositions[USER_B];
  results.push({
    id: "2.4",
    name: "Multiplayer Scene Isolation",
    expected: "A in LOC_2, B in LOC_1",
    observed: `A: ${posA}, B: ${posB}`,
    success: posA === LOC_2 && posB === LOC_1
  });

  return results;
}
