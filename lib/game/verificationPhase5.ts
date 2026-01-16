import { GameState } from "@/lib/types/game";
import { WorldEntity } from "@/lib/types/entity";
import { applyAISignals } from "@/lib/game/entityHelpers";
import { compilePrompt } from "@/lib/game/promptEngine";
import { AIChatSignals } from "@/lib/types/ai";

export interface TestResult {
  id: string;
  name: string;
  expected: string;
  observed: string;
  success: boolean;
}

const USER_A = "user-a";
const USER_B = "user-b";
const PLAYER_A = "player-a";
const PLAYER_B = "player-b";
const LOC_1 = "loc-1";
const LOC_2 = "loc-2";

function createPhase5MockState(): GameState {
  const commonStats = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
  
  const entities: Record<string, WorldEntity> = {
    [PLAYER_A]: {
      id: PLAYER_A, type: "player", name: "Hero A", description: "Brave", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: { userId: USER_A, hp: 10, maxHp: 10, stats: commonStats } as any
    },
    [PLAYER_B]: {
      id: PLAYER_B, type: "player", name: "Hero B", description: "Wise", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: { userId: USER_B, hp: 10, maxHp: 10, stats: commonStats } as any
    },
    [LOC_1]: {
      id: LOC_1, type: "location", name: "Dungeon Entrance", description: "Dark", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: { areaId: "area-1", dangerLevel: 0.1, turnCounter: 0, connectedLocationIds: [], goal: { description: "Enter", status: "PENDING" } } as any
    },
    [LOC_2]: {
      id: LOC_2, type: "location", name: "Boss Chamber", description: "Scary", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: { areaId: "area-1", dangerLevel: 0.5, turnCounter: 0, connectedLocationIds: [], goal: { description: "Kill", status: "PENDING" } } as any
    }
  };

  return {
    campaignId: "verif-p5",
    sessionId: "sess-p5",
    phase: "PLAYER_INPUT",
    phaseType: "PRIORITY",
    turnOrder: [PLAYER_A, PLAYER_B],
    activeCharacterId: PLAYER_A,
    scene: { location: LOC_1, description: "Entrance" },
    playerPositions: { [USER_A]: LOC_1, [USER_B]: LOC_1 },
    entities,
    activeCombats: {},
    pendingActions: {},
    pendingRolls: [],
    campaignSeed: { 
      theme: "Memory Test", 
      worldTension: 0, 
      pvpEnabled: false, 
      worldEvents: ["The gate was opened."], 
      questFlags: { dragon_slain: true },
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

export async function runVerificationPhase5(): Promise<TestResult[]> {
  const results: TestResult[] = [];
  let state = createPhase5MockState();
  console.log("[VERIF-P5] Started Phase 5 tests");

  // Test 5.1: Memory Proposal & Approval (Player Scope)
  const signal51: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [{
      name: "Personal Resolve",
      description: "I swear to avenge my fallen kin.",
      scope: "player",
      reason: "Character backstory motivation"
    }]
  };
  state = applyAISignals(state, signal51);
  const memory51 = state.memories.find(m => m.name === "Personal Resolve");
  const prompt51 = compilePrompt(state, PLAYER_A);
  const success51 = !!memory51 && memory51.targetId === USER_A && prompt51.includes("Personal Resolve");
  console.log(`[VERIF-P5] Test 5.1: ${success51 ? "PASS" : "FAIL"}`);
  
  results.push({
    id: "5.1",
    name: "Memory Proposal & Approval (Player)",
    expected: "Approved with targetId=USER_A and visible in prompt",
    observed: `TargetId: ${memory51?.targetId}, In Prompt: ${prompt51.includes("Personal Resolve")}`,
    success: success51
  });

  // Test 5.2: Scene Memory Sharing
  const signal52: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [{
      name: "The Creaking Gate",
      description: "We heard a loud noise behind us.",
      scope: "scene",
      reason: "Environmental observation"
    }]
  };
  state = applyAISignals(state, signal52);
  const promptA52 = compilePrompt(state, PLAYER_A);
  const promptB52 = compilePrompt(state, PLAYER_B); // Player B is in the same scene LOC_1
  const success52 = promptA52.includes("The Creaking Gate") && promptB52.includes("The Creaking Gate");
  console.log(`[VERIF-P5] Test 5.2: ${success52 ? "PASS" : "FAIL"}`);
  
  results.push({
    id: "5.2",
    name: "Scene Memory Sharing",
    expected: "Visible to both players in the same scene",
    observed: `A sees: ${promptA52.includes("The Creaking Gate")}, B sees: ${promptB52.includes("The Creaking Gate")}`,
    success: success52
  });

  // Test 5.3: Player Memory Isolation
  const promptB53 = compilePrompt(state, PLAYER_B);
  const success53 = !promptB53.includes("Personal Resolve"); // Personal Resolve belongs to USER_A
  console.log(`[VERIF-P5] Test 5.3: ${success53 ? "PASS" : "FAIL"}`);
  
  results.push({
    id: "5.3",
    name: "Player Memory Isolation",
    expected: "Player A's memory invisible to Player B",
    observed: `B sees A's memory: ${promptB53.includes("Personal Resolve")}`,
    success: success53
  });

  // Test 5.4: Split-Party Isolation
  // Move Player B to LOC_2
  state.playerPositions[USER_B] = LOC_2;
  const promptB54 = compilePrompt(state, PLAYER_B);
  const success54 = !promptB54.includes("The Creaking Gate"); // The Creaking Gate is at LOC_1
  console.log(`[VERIF-P5] Test 5.4: ${success54 ? "PASS" : "FAIL"}`);
  
  results.push({
    id: "5.4",
    name: "Split-Party Isolation",
    expected: "Scene memory LOC_1 invisible to Player B at LOC_2",
    observed: `B sees LOC_1 memory: ${promptB54.includes("The Creaking Gate")}`,
    success: success54
  });

  // Test 5.5: Validate Global Canon constraints (Should be Downgraded, not Rejected)
  const signal55: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [{
      name: "The Hidden Truth",
      description: "The King is actually a lich.", // No basis in state
      scope: "global",
      reason: "Hallucination test"
    }]
  };
  state = applyAISignals(state, signal55);
  const mem55 = state.memories.find(m => m.name === "The Hidden Truth");
  const success55 = !!mem55 && mem55.canon === "soft";
  console.log(`[VERIF-P5] Test 5.5: ${success55 ? "PASS" : "FAIL"}`);
  
  results.push({
    id: "5.5",
    name: "Global Validation (Downgrade)",
    expected: "Downgraded to Soft (No basis in state)",
    observed: `Accepted: ${!!mem55}, Canon: ${mem55?.canon}`,
    success: success55
  });

  // Test 5.6: Global Validation (ACCEPTED)
  const signal56: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [{
      name: "The Dragon's End",
      description: "Because the dragon_slain flag is set, we are safe.", // Mentions dragon_slain
      scope: "global",
      reason: "World state deduction"
    }]
  };
  state = applyAISignals(state, signal56);
  const memory56 = state.memories.find(m => m.name === "The Dragon's End");
  const success56 = !!memory56;
  console.log(`[VERIF-P5] Test 5.6: ${success56 ? "PASS" : "FAIL"}`);
  
  results.push({
    id: "5.6",
    name: "Global Validation (Accepted)",
    expected: "Approved (References dragon_slain)",
    observed: `Accepted: ${success56}`,
    success: success56
  });

  // Test 5.7: Duplicate Rejection (Timestamp Update Only)
  const firstTimestamp = memory51?.timestamp || 0;
  console.log(`[VERIF-P5] Test 5.7: firstTimestamp: ${firstTimestamp}`);
  // Delay slightly to ensure different timestamp
  await new Promise(r => setTimeout(r, 10));
  state = applyAISignals(state, signal51); // Repeat Personal Resolve
  const repeatMemory = state.memories.find(m => m.name === "Personal Resolve");
  console.log(`[VERIF-P5] Test 5.7: repeatMemory timestamp: ${repeatMemory?.timestamp}`);
  const success57 = state.memories.filter(m => m.name === "Personal Resolve").length === 1 && !!repeatMemory && repeatMemory.timestamp > firstTimestamp;
  console.log(`[VERIF-P5] Test 5.7: ${success57 ? "PASS" : "FAIL"}`);

  results.push({
    id: "5.7",
    name: "Duplicate De-duplication",
    expected: "No new entry, timestamp updated",
    observed: `Count: ${state.memories.filter(m => m.name === "Personal Resolve").length}, Newer: ${repeatMemory ? repeatMemory.timestamp > firstTimestamp : "N/A"}`,
    success: success57
  });

  // Test 5.8: Per-Turn Memory Cap (Max 1)
  const signal58: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [
      { name: "Cap 1", description: "Test 1", scope: "player", reason: "Test overflow 1" },
      { name: "Cap 2", description: "Test 2", scope: "player", reason: "Test overflow 2" }
    ]
  };
  const initialCount = state.memories.length;
  state = applyAISignals(state, signal58);
  const success58 = state.memories.length === initialCount + 1 && !!state.memories.find(m => m.name === "Cap 1") && !state.memories.find(m => m.name === "Cap 2");
  console.log(`[VERIF-P5] Test 5.8: ${success58 ? "PASS" : "FAIL"}`);

  results.push({
    id: "5.8",
    name: "Per-Turn Memory Cap (Max 1)",
    expected: "Only 'Cap 1' added, 'Cap 2' ignored",
    observed: `Memory count increased by: ${state.memories.length - initialCount}, Cap 2 found: ${!!state.memories.find(m => m.name === "Cap 2")}`,
    success: success58
  });

  console.log("[VERIF-P5] Finished Phase 5 tests");
  return results;
}
