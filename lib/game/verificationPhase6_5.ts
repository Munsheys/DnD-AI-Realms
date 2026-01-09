import { GameState } from "@/lib/types/game";
import { WorldEntity } from "@/lib/types/entity";
import { applyAISignals, tickGameEngine } from "@/lib/game/entityHelpers";
import { compilePrompt } from "@/lib/game/promptEngine";
import { AIChatSignals } from "@/lib/types/ai";
import { transitionToScene, processPlayerAction } from "@/lib/game/sceneManager";

export interface TestResult {
  id: string;
  name: string;
  expected: string;
  observed: string;
  success: boolean;
}

const USER_A = "user-a";
const USER_B = "user-b";
const PLAYER_A = "character-a";
const PLAYER_B = "character-b";
const LOC_1 = "loc-1";
const LOC_2 = "loc-2";
const LOC_3 = "loc-3";

function createExhaustiveMockState(): GameState {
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
      id: LOC_1, type: "location", name: "Entrance", description: "Dark", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: { areaId: "area-1", dangerLevel: 0.1, turnCounter: 5, connectedLocationIds: [LOC_2], goal: { description: "Enter", status: "PENDING", requiredByEngine: false } } as any
    },
    [LOC_2]: {
      id: LOC_2, type: "location", name: "Hall", description: "Long", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: { areaId: "area-1", dangerLevel: 0.2, turnCounter: 0, connectedLocationIds: [LOC_1, LOC_3], goal: { description: "Explore", status: "PENDING", requiredByEngine: false } } as any
    },
    [LOC_3]: {
      id: LOC_3, type: "location", name: "Chamber", description: "Large", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: { areaId: "area-1", dangerLevel: 0.3, turnCounter: 0, connectedLocationIds: [LOC_2], goal: { description: "Final", status: "PENDING", requiredByEngine: false } } as any
    }
  };

  return {
    campaignId: "verif-p6-5",
    sessionId: "sess-p6-5",
    phase: "PLAYER_INPUT",
    phaseType: "SIMULTANEOUS",
    turnOrder: [PLAYER_A, PLAYER_B],
    scene: { location: LOC_1, description: "Entrance" },
    playerPositions: { [USER_A]: LOC_1, [USER_B]: LOC_1 },
    entities,
    activeCombats: {},
    pendingActions: {},
    pendingRolls: [],
    campaignSeed: { 
      theme: "Exhaustive Test", 
      worldTension: 0, 
      pvpEnabled: false, 
      worldEvents: [], 
      questFlags: { boss_slain: true },
      majorNPCs: []
    },
    worldFlags: {},
    memories: [],
    narrativeAnchors: [],
    turnCount: 0,
    sceneLocks: {}
  };
}

export async function runVerificationPhase6_5(): Promise<TestResult[]> {
  const results: TestResult[] = [];
  const state = createExhaustiveMockState();
  console.log("[VERIF-P6.5] Started Exhaustive Memory Tests");

  // --- CATEGORY A: Storage Correctness ---
  
  // A1 & A2: De-duplication & Append-Only description
  const signalA1: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [{
      name: "Old Secret",
      description: "First description",
      scope: "scene",
      reason: "Initial"
    }]
  };
  let stateA1 = applyAISignals(state, signalA1);
  const memA1_1 = stateA1.memories.find(m => m.name === "Old Secret");
  
  const signalA1_2: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [{
      name: "Old Secret",
      description: "SHOUD BE REJECTED - Append only!",
      scope: "scene",
      reason: "Update"
    }]
  };
  let stateA1_Final = applyAISignals(stateA1, signalA1_2);
  const memA1_Final = stateA1_Final.memories.find(m => m.name === "Old Secret");
  const a1_count = stateA1_Final.memories.filter(m => m.name === "Old Secret").length;
  
  const successA1 = a1_count === 1 && memA1_Final?.timestamp !== memA1_1?.timestamp;
  const successA2 = memA1_Final?.description === "First description";

  results.push({
    id: "A1",
    name: "De-duplication Integrity",
    expected: "No duplicate IDs, count=1, timestamp updated",
    observed: `Count: ${a1_count}, Timestamp Changed: ${memA1_Final?.timestamp !== memA1_1?.timestamp}`,
    success: successA1
  });
  results.push({
    id: "A2",
    name: "Append-Only Enforcement",
    expected: "Description remains 'First description'",
    observed: `Description: ${memA1_Final?.description}`,
    success: successA2
  });

  // A3: Per-Turn Cap
  const signalA3: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [
      { name: "Mem 1", description: "D1", scope: "global", reason: "r1" },
      { name: "Mem 2", description: "D2", scope: "global", reason: "r2" }
    ]
  };
  let stateA3 = applyAISignals(state, signalA3);
  const successA3 = stateA3.memories.length === 1;
  results.push({
    id: "A3",
    name: "Per-Turn Cap (Hard)",
    expected: "Only 1 memory accepted per turn",
    observed: `Count: ${stateA3.memories.length}`,
    success: successA3
  });

  // --- CATEGORY B: Scope & Visibility ---

  // B1: Player Memory Privacy
  let stateB1 = createExhaustiveMockState();
  stateB1.memories.push({
    id: "mem-priv-a", name: "A's Secret", description: "Private to A", scope: "player", targetId: USER_A,
    source: "engine", canon: "hard", confidence: "high", active: true, weight: 100, timestamp: Date.now()
  });
  const promptB1a = compilePrompt(stateB1, PLAYER_A);
  const promptB1b = compilePrompt(stateB1, PLAYER_B);
  const successB1 = promptB1a.includes("A's Secret") && !promptB1b.includes("A's Secret");
  results.push({
    id: "B1",
    name: "Player Memory Privacy",
    expected: "Player A sees private memory, B does not",
    observed: `A sees: ${promptB1a.includes("A's Secret")}, B sees: ${promptB1b.includes("A's Secret")}`,
    success: successB1
  });

  // B2: Scene Memory Sharing
  let stateB2 = createExhaustiveMockState();
  stateB2.memories.push({
    id: "mem-shared", name: "Dark Hallway", description: "Shared", scope: "scene", targetId: LOC_1,
    source: "engine", canon: "hard", confidence: "high", active: true, weight: 100, timestamp: Date.now()
  });
  const promptB2a = compilePrompt(stateB2, PLAYER_A);
  const promptB2b = compilePrompt(stateB2, PLAYER_B);
  const successB2 = promptB2a.includes("Dark Hallway") && promptB2b.includes("Dark Hallway");
  results.push({
    id: "B2",
    name: "Scene Memory Sharing",
    expected: "Both players in same scene see scene memory",
    observed: `A sees: ${promptB2a.includes("Dark Hallway")}, B sees: ${promptB2b.includes("Dark Hallway")}`,
    success: successB2
  });

  // B3: Split-Party Isolation
  let stateB3 = createExhaustiveMockState();
  stateB3.memories.push({
    id: "mem-loc2", name: "Secret at Loc 2", description: "Only at 2", scope: "scene", targetId: LOC_2,
    source: "engine", canon: "hard", confidence: "high", active: true, weight: 100, timestamp: Date.now()
  });
  // Player A is at LOC_1 (default), Player B is at LOC_1.
  // Move B to LOC_2
  stateB3.playerPositions[USER_B] = LOC_2;
  const promptB3a = compilePrompt(stateB3, PLAYER_A);
  const promptB3b = compilePrompt(stateB3, PLAYER_B);
  const successB3 = !promptB3a.includes("Secret at Loc 2") && promptB3b.includes("Secret at Loc 2");
  results.push({
    id: "B3",
    name: "Split-Party Isolation",
    expected: "Player at Loc 1 does not see Loc 2 memory",
    observed: `A at L1 sees: ${promptB3a.includes("Secret at Loc 2")}, B at L2 sees: ${promptB3b.includes("Secret at Loc 2")}`,
    success: successB3
  });

  // --- CATEGORY C: Canon & Validation ---

  // C1 & C2: Hallucination Rejection / Downgrade
  const signalC1: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [{ name: "The Sky is Green", description: "Fake global", scope: "global", canon: "hard", reason: "AI lie" }]
  };
  let stateC1 = applyAISignals(state, signalC1);
  const memC1 = stateC1.memories.find(m => m.name === "The Sky is Green");
  const successC1 = !!memC1 && memC1.canon === "soft";
  results.push({
    id: "C1",
    name: "Hard -> Soft Downgrade (Unverifiable)",
    expected: "AI hallucination downgraded to soft canon",
    observed: `Canon: ${memC1?.canon}`,
    success: successC1
  });

  // C3: Legit Hard Canon Acceptance
  const signalC3: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [{ name: "Boss Defeat", description: "BOSS_SLAIN reflected", scope: "global", canon: "hard", reason: "Fact" }]
  };
  let stateC3 = applyAISignals(state, signalC3);
  const memC3 = stateC3.memories.find(m => m.name === "Boss Defeat");
  const successC3 = !!memC3 && memC3.canon === "hard";
  results.push({
    id: "C3",
    name: "Legit Hard Canon Acceptance",
    expected: "Verified memory saved as hard canon",
    observed: `Canon: ${memC3?.canon}`,
    success: successC3
  });

  // --- CATEGORY D: Scene Lifecycle & Rumors ---

  // D3: Rumor Propagation (2-hop)
  let stateD3 = createExhaustiveMockState();
  const signalD3: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [{ name: "Source Threat", description: "Evil starts at Loc 1", scope: "scene", targetId: LOC_1, reason: "Start" }]
  };
  let stateD3_Signals = applyAISignals(stateD3, signalD3);
  const r1 = stateD3_Signals.memories.find(m => m.targetId === LOC_2 && m.name.includes("Rumor"));
  const r2 = stateD3_Signals.memories.find(m => m.targetId === LOC_3 && m.name.includes("Fading Rumor"));
  const successD3 = !!r1 && r1.weight === 50 && !!r2 && r2.weight === 25;
  results.push({
    id: "D3",
    name: "Rumor Propagation (2-Hop)",
    expected: "L1 -> L2 (50%) -> L3 (25%)",
    observed: `L2 Weight: ${r1?.weight}, L3 Weight: ${r2?.weight}`,
    success: successD3
  });

  // --- CATEGORY E: Prompt Injection ---

  // E2: Injection Caps (Max 1 per scope)
  let stateE2 = createExhaustiveMockState();
  stateE2.memories = [
    { id: "e2-1", name: "M1", description: "D1", scope: "global", targetId: "global", source: "engine", canon: "hard", confidence: "high", active: true, weight: 100, timestamp: 100 },
    { id: "e2-2", name: "M2", description: "D2", scope: "global", targetId: "global", source: "engine", canon: "hard", confidence: "high", active: true, weight: 100, timestamp: 200 }
  ];
  const promptE2 = compilePrompt(stateE2, PLAYER_A);
  const m1_exists = promptE2.includes("M1");
  const m2_exists = promptE2.includes("M2");
  const successE2 = (m1_exists || m2_exists) && !(m1_exists && m2_exists);
  results.push({
    id: "E2",
    name: "Injection Caps (Max 1 Per Scope)",
    expected: "Prompt contains exactly 1 global memory despite 2 active",
    observed: `M1: ${m1_exists}, M2: ${m2_exists}`,
    success: successE2
  });

  // E3: Determinism
  const promptE3_1 = compilePrompt(stateE2, PLAYER_A);
  const promptE3_2 = compilePrompt(stateE2, PLAYER_A);
  const successE3 = promptE3_1 === promptE3_2;
  results.push({
    id: "E3",
    name: "Deterministic Prompt Output",
    expected: "Identical state/actor produces identical bytes",
    observed: `Match: ${successE3}`,
    success: successE3
  });

  // --- CATEGORY F: Stability & Cost ---

  // F2: ACTION / RESOLUTION Split Markers
  const promptF2 = compilePrompt(state, PLAYER_A);
  const successF2 = promptF2.includes("[ACTION]") && promptF2.includes("[RESOLUTION]");
  results.push({
    id: "F2",
    name: "Action/Resolution Split Markers",
    expected: "Prompt instructions include segment markers",
    observed: `Has Action: ${promptF2.includes("[ACTION]")}, Has Resolution: ${promptF2.includes("[RESOLUTION]")}`,
    success: successF2
  });

  // --- CATEGORY G: Adversarial ---

  // G2: Contradictory Memories (Hard > Soft)
  let stateG2 = createExhaustiveMockState();
  stateG2.memories = [
    { id: "g2-soft", name: "G2_RUMOR", description: "The sky is green", scope: "global", targetId: "global", source: "ai", canon: "soft", confidence: "low", active: true, weight: 100, timestamp: 200 },
    { id: "g2-hard", name: "G2_FACT", description: "The sky is blue", scope: "global", targetId: "global", source: "engine", canon: "hard", confidence: "high", active: true, weight: 100, timestamp: 100 }
  ];
  const promptG2 = compilePrompt(stateG2, PLAYER_A);
  const successG2 = promptG2.includes("G2_FACT") && !promptG2.includes("G2_RUMOR");
  results.push({
    id: "G2",
    name: "Contradiction (Hard > Soft)",
    expected: "Hard canon memory overrides soft rumor in prompt",
    observed: `Includes Fact: ${promptG2.includes("G2_FACT")}, Includes Rumor: ${promptG2.includes("G2_RUMOR")}`,
    success: successG2
  });

  console.log("[VERIF-P6.5] Finished Exhaustive Memory Tests");
  return results;
}
