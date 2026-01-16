import { GameState } from "@/lib/types/game";
import { WorldEntity } from "@/lib/types/entity";
import { applyAISignals } from "@/lib/game/entityHelpers";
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
const PLAYER_A = "character-a";
const LOC_1 = "loc-1";
const LOC_2 = "loc-2";

function createPhase6MockState(): GameState {
  const commonStats = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
  
  const entities: Record<string, WorldEntity> = {
    [PLAYER_A]: {
      id: PLAYER_A, type: "player", name: "Hero A", description: "Brave", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: { userId: USER_A, hp: 10, maxHp: 10, stats: commonStats } as any
    },
    [LOC_1]: {
      id: LOC_1, type: "location", name: "Dungeon Entrance", description: "Dark", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: { areaId: "area-1", dangerLevel: 0.1, turnCounter: 5, connectedLocationIds: [LOC_2], goal: { description: "Enter", status: "PENDING", requiredByEngine: false } } as any
    },
    [LOC_2]: {
      id: LOC_2, type: "location", name: "Boss Chamber", description: "Scary", status: "active",
      createdAt: Date.now(), createdBy: "system", persistence: "persistent", lastModified: Date.now(),
      data: { areaId: "area-1", dangerLevel: 0.5, turnCounter: 0, connectedLocationIds: [LOC_1], goal: { description: "Kill", status: "PENDING", requiredByEngine: false } } as any
    }
  };

  return {
    campaignId: "verif-p6",
    sessionId: "sess-p6",
    phase: "PLAYER_INPUT",
    phaseType: "SIMULTANEOUS",
    turnOrder: [PLAYER_A],
    scene: { location: LOC_1, description: "Entrance" },
    playerPositions: { [USER_A]: LOC_1 },
    entities,
    activeCombats: {},
    pendingActions: {},
    pendingRolls: [],
    campaignSeed: { 
      theme: "Hardening Test", 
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

export async function runVerificationPhase6(): Promise<TestResult[]> {
  const results: TestResult[] = [];
  let state = createPhase6MockState();
  console.log("[VERIF-P6] Started Phase 6 tests");

  // Test 6.1 & 6.4: Soft Canon Downgrade & Source/Confidence
  const signal61: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [{
      name: "Hallucinated Fact",
      description: "The moon is made of blue cheese.",
      scope: "global",
      canon: "hard", // AI suggests hard
      reason: "Imagination"
    }]
  };
  let resultState61 = applyAISignals(state, signal61);
  const memory61 = resultState61.memories.find(m => m.name === "Hallucinated Fact");
  const success61 = !!memory61 && memory61.canon === "soft" && memory61.confidence === "medium" && memory61.source === "ai";
  
  results.push({
    id: "6.1",
    name: "Soft Canon Downgrade",
    expected: "Downgraded to soft, confidence=medium, source=ai",
    observed: `Canon: ${memory61?.canon}, Conf: ${memory61?.confidence}, Source: ${memory61?.source}`,
    success: success61
  });

  // Test 6.2: Hard Canon Approval (with basis)
  const signal62: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [{
      name: "The Slain Dragon",
      description: "We recall the dragon_slain flag being set.", // Basis in state
      scope: "global",
      canon: "hard",
      reason: "Reflecting truth"
    }]
  };
  let resultState62 = applyAISignals(state, signal62);
  const memory62 = resultState62.memories.find(m => m.name === "The Slain Dragon");
  const success62 = !!memory62 && memory62.canon === "hard";
  
  results.push({
    id: "6.2",
    name: "Hard Canon Approval (Basis Found)",
    expected: "Approved as hard canon",
    observed: `Canon: ${memory62?.canon}`,
    success: success62
  });

  // Test 6.3: Scene Memory Eviction & Reactivation
  let state63 = createPhase6MockState();
  state63.memories.push({
    id: "mem-loc1", name: "Gate Noise", description: "Noise at entrance", scope: "scene", targetId: LOC_1,
    source: "engine", canon: "hard", confidence: "high", active: true, weight: 100, timestamp: Date.now()
  });
  
  // Transition player out of LOC_1 to LOC_2
  const transitionResult = transitionToScene(state63, USER_A, LOC_2);
  let state63After = transitionResult.newState;
  const memLoc1After = state63After.memories.find(m => m.id === "mem-loc1");
  const success63a = memLoc1After?.active === false;
  
  // Transition back to LOC_1 (force to bypass turn count gating)
  const backTransition = transitionToScene(state63After, USER_A, LOC_1, true);
  let state63Back = backTransition.newState;
  const memLoc1Back = state63Back.memories.find(m => m.id === "mem-loc1");
  const success63b = memLoc1Back?.active === true;
  
  results.push({
    id: "6.3",
    name: "Scene Memory Eviction & Reactivation",
    expected: "Inactive when empty, Active when entered",
    observed: `Inactive on leave: ${success63a} (State: ${memLoc1After?.active}), Active on return: ${success63b} (State: ${memLoc1Back?.active}, Target: ${memLoc1Back?.targetId}, Scope: ${memLoc1Back?.scope})`,
    success: success63a && success63b
  });

  // Test 6.5: Prompt Ordering
  let state65 = createPhase6MockState();
  state65.memories = [
    { id: "soft-1", name: "Rumor", description: "Stuff", scope: "global", targetId: "global", source: "ai", canon: "soft", confidence: "low", active: true, weight: 100, timestamp: Date.now() },
    { id: "hard-1", name: "Fact", description: "Truth", scope: "global", targetId: "global", source: "engine", canon: "hard", confidence: "high", active: true, weight: 100, timestamp: Date.now() + 10 }
  ];
  state65.turnCount = 1;
  const prompt65 = compilePrompt(state65, PLAYER_A);
  const hardIdx = prompt65.indexOf("[HARD CANON]");
  const softIdx = prompt65.indexOf("[SOFT CANON]");
  const success65 = hardIdx !== -1 && softIdx !== -1 && hardIdx < softIdx;
  
  results.push({
    id: "6.5",
    name: "Prompt Injection Ordering",
    expected: "Hard Canon injected before Soft Canon",
    observed: `Hard index: ${hardIdx}, Soft index: ${softIdx}`,
    success: success65
  });

  // Test 6.6: Narrative Anchor Injection (Every 10 turns)
  let state66 = createPhase6MockState();
  state66.turnCount = 10;
  state66.narrativeAnchors = [{ 
    id: "anc-1", name: "The Prophecy", description: "Fate"
  }];
  const prompt66 = compilePrompt(state66, PLAYER_A);
  const success66 = prompt66.includes("[NARRATIVE ANCHORS]") && prompt66.includes("The Prophecy");
  
  results.push({
    id: "6.6",
    name: "Narrative Anchor Injection (T=10)",
    expected: "Anchors injected at turn 10",
    observed: `Injected: ${prompt66.includes("[NARRATIVE ANCHORS]")}`,
    success: success66
  });

  // Test 6.7: Caps
  let state67 = createPhase6MockState();
  const signal67: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [
        { name: "Mem 1", description: "D1", scope: "player", reason: "test" },
        { name: "Mem 2", description: "D2", scope: "player", reason: "test" }
    ]
  };
  state67 = applyAISignals(state67, signal67);
  const cap1Success = state67.memories.length === 1;
  
  // Test scope cap (max 2 active)
  state67.memories = [
    { id: "m1", name: "A1", description: "D1", scope: "player", targetId: USER_A, source: "ai", canon: "soft", confidence: "low", active: true, weight: 100, timestamp: Date.now() - 100 },
    { id: "m2", name: "A2", description: "D2", scope: "player", targetId: USER_A, source: "ai", canon: "soft", confidence: "low", active: true, weight: 100, timestamp: Date.now() - 50 }
  ];
  const signal67b: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [{ name: "Mem 3", description: "D3", scope: "player", reason: "test" }]
  };
  state67 = applyAISignals(state67, signal67b);
  const activeCount = state67.memories.filter(m => m.scope === "player" && m.targetId === USER_A && m.active).length;
  const success67 = cap1Success && activeCount === 2;

  results.push({
    id: "6.7",
    name: "Per-Turn & Scope Caps",
    expected: "Max 1 per turn, Max 1 per scope in prompt",
    observed: `Turn cap: ${cap1Success}, Active count in array: ${activeCount}`,
    success: success67
  });

  // Test 6.8: Rumor Spread
  let state68 = createPhase6MockState();
  const signal68: AIChatSignals = {
    schemaVersion: 1,
    createMemories: [{
      name: "Dragon Sighting",
      description: "A dragon was seen near the entrance.",
      scope: "scene",
      reason: "Atmosphere"
    }]
  };
  state68 = applyAISignals(state68, signal68);
  const rumors = state68.memories.filter((m: any) => m.targetId === LOC_2 && m.name.includes("Rumor"));
  const success68 = rumors.length > 0 && rumors[0].weight === 50 && rumors[0].canon === "soft";

  results.push({
    id: "6.8",
    name: "Rumor Spread",
    expected: "Rumor spreads to neighbor with 50% weight",
    observed: `Rumor count: ${rumors.length}, Weight: ${rumors[0]?.weight}`,
    success: success68
  });

  // Test 6.9: Weight Decay
  let state69 = createPhase6MockState();
  state69.memories = [{
    id: "m-decay", name: "Fading Rumor", description: "Old news", scope: "global", targetId: "global",
    source: "ai", canon: "soft", confidence: "low", active: true, weight: 15, timestamp: Date.now()
  }];
  // Move forward 1 turn
  const actionResult69 = processPlayerAction(state69, USER_A, "Wait");
  const state69After = actionResult69.newState;
  const mem69 = state69After.memories.find((m: any) => m.id === "m-decay");
  const success69a = !!(mem69 && mem69.weight === 5);
  
  // Another turn should deactivate it
  const state69Final = processPlayerAction(state69After, USER_A, "Wait").newState;
  const mem69Final = state69Final.memories.find((m: any) => m.id === "m-decay");
  const success69b = !!(mem69Final && mem69Final.active === false);

  results.push({
    id: "6.9",
    name: "Rumor Weight Decay",
    expected: "Weight -10 per turn, Inactive at 0",
    observed: `T+1 Weight: ${mem69?.weight}, T+2 Active: ${mem69Final?.active}`,
    success: success69a && success69b
  });

  // Test 6.10: Action/Resolution Fragments
  const prompt610 = compilePrompt(state, PLAYER_A);
  const success610 = prompt610.includes("[ACTION]") && prompt610.includes("[RESOLUTION]");

  results.push({
    id: "6.10",
    name: "Prompt Segment Markers",
    expected: "Instructions include [ACTION] and [RESOLUTION]",
    observed: `Includes Action: ${prompt610.includes("[ACTION]")}, Resp: ${prompt610.includes("[RESOLUTION]")}`,
    success: success610
  });

  console.log("[VERIF-P6] Finished Phase 6 tests");
  return results;
}
