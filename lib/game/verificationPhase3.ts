import { GameState } from "@/lib/types/game";
import { WorldEntity, LocationData } from "@/lib/types/entity";
import { compilePrompt, EngineDirective } from "@/lib/game/promptEngine";
import { generateValidatedNarration, narratorDeps } from "@/lib/llm/narratorService";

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

function createPhase3MockState(): GameState {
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
      id: LOC_1, type: "location", name: "Sunlit Clearing", description: "Sunlit Clearing", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: {
        areaId: "area-1",
        connectedLocationIds: [LOC_2],
        dangerLevel: 0.1,
        startingDangerLevel: 0.1,
        turnCounter: 0,
        goal: { description: "Explore", status: "PENDING", requiredByEngine: true }
      } as any
    },
    [LOC_2]: {
      id: LOC_2, type: "location", name: "Dark Cave", description: "Dark Cave", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: {
        areaId: "area-1",
        connectedLocationIds: [LOC_1],
        dangerLevel: 0.5,
        startingDangerLevel: 0.5,
        turnCounter: 0,
        goal: { description: "Enter deep", status: "PENDING", requiredByEngine: true }
      } as any
    },
    "ent-destroyed": {
      id: "ent-destroyed", type: "item", name: "Smashed Barrel", description: "Smashed Barrel", status: "destroyed",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: { locationId: LOC_1 } as any
    }
  };

  return {
    campaignId: "verif-p3",
    sessionId: "sess-p3",
    phase: "PLAYER_INPUT",
    phaseType: "PRIORITY",
    turnOrder: [PLAYER_A, PLAYER_B],
    scene: { location: LOC_1, description: "Start" },
    playerPositions: { [USER_A]: LOC_1, [USER_B]: LOC_2 },
    entities,
    activeCombats: {},
    pendingActions: {},
    pendingRolls: [],
    campaignSeed: { 
        theme: "Testing", 
        worldTension: 0, 
        pvpEnabled: false, 
        worldEvents: ["The party arrived at the clearing."], 
        questFlags: { met_mystic: true },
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

export async function runVerificationPhase3(): Promise<TestResult[]> {
  const results: TestResult[] = [];
  const state = createPhase3MockState();

  // Test 3.1: AI Narration & Authority (Engine Directive Inclusion)
  const directive: EngineDirective = { 
    type: "ACTION_REJECTED", 
    reason: "MECHANICAL_GATING", 
    payload: { originalError: "[SYSTEM] Turns < 3" } 
  };
  const prompt1 = compilePrompt(state, PLAYER_A, directive);
  const success31 = prompt1.includes("[DIRECTIVE FROM ENGINE]") && prompt1.includes("MECHANICAL_GATING");
  results.push({
    id: "3.1",
    name: "AI Authority (Engine Directive Inclusion)",
    expected: "Prompt includes [DIRECTIVE FROM ENGINE] and rejection reason",
    observed: success31 ? "Directive found" : "Directive missing",
    success: success31
  });

  // Test 3.2: Multiplayer & Scene Isolation
  const promptA = compilePrompt(state, PLAYER_A);
  const promptB = compilePrompt(state, PLAYER_B);
  // Neighbors ARE visible, so just check that B's current location (Dark Cave) is NOT A's current location
  const isoA = promptA.includes("Sunlit Clearing") && promptA.includes("[CURRENT SCENE]"); 
  // We can verify that Dark Cave is listed in neighbors, but definitely NOT in [CURRENT SCENE]
  // Ideally, parsing the prompt is better, but simple inclusion checks:
  const isoDetailsA = !promptA.includes("Name: Dark Cave"); // Ensure current scene name isn't Dark Cave
  
  const isoB = promptB.includes("Dark Cave") && !promptB.includes("Name: Sunlit Clearing");
  results.push({
    id: "3.2",
    name: "Multiplayer Scene Isolation",
    expected: "Prompt A != Prompt B scene context",
    observed: `A-Iso: ${isoA && isoDetailsA}, B-Iso: ${isoB}`,
    success: isoA && isoDetailsA && isoB
  });

  // Test 3.3: Prompt Context Control (Destroyed Entities & Flags)
  // Check for STATUS: destroyed (case sensitive)
  const success33 = promptA.includes("Smashed Barrel") && promptA.includes("STATUS: destroyed") && promptA.includes("The party arrived at the clearing.");
  results.push({
    id: "3.3",
    name: "Prompt Context Control",
    expected: "Includes destroyed entities and world events",
    observed: success33 ? "Context correct" : "Missing context items",
    success: success33
  });

  // Test 3.4: Failure & Pause Handling (Re-verify logic chain)
  const originalCall = narratorDeps.callOllama;
  const originalLog = narratorDeps.logSignalFailure;
  narratorDeps.logSignalFailure = async () => {}; // No-op

  narratorDeps.callOllama = async () => ({
    text: "Error! __SIGNALS__ { \"schemaVersion\": -1 }",
    model: "mock-error",
    tokensUsed: 0,
    durationMs: 0
  });
  
  const narResult = await generateValidatedNarration("verif-p3", state, PLAYER_A);
  const success34 = narResult.error === "SIGNAL_RETRY_EXHAUSTED";
  results.push({
    id: "3.4",
    name: "Failure & Pause Handling",
    expected: "RETRY_EXHAUSTED returned on repeated invalid signals",
    observed: `Error: ${narResult.error}`,
    success: success34
  });
  narratorDeps.callOllama = originalCall;
  narratorDeps.logSignalFailure = originalLog;
  
  // Test 3.5: Determinism
  const promptD1 = compilePrompt(state, PLAYER_A);
  const promptD2 = compilePrompt(state, PLAYER_A);
  const success35 = promptD1 === promptD2;
  results.push({
    id: "3.5",
    name: "Deterministic Prompt Generation",
    expected: "Identical prompts for identical state",
    observed: success35 ? "Matches" : "Mismatches",
    success: success35
  });

  return results;
}
