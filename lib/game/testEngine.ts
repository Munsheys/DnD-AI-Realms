import { generateSceneGraph } from "./graphGenerator";
import { transitionToScene } from "./sceneManager";
import { checkCombatProbability } from "./combatLogic";
import { validateSignals } from "@/lib/types/ai";
import { GameState } from "@/lib/types/game";
import { LocationData } from "@/lib/types/entity";

export async function runEngineTests() {
  const diagnosticLogs: string[] = ["Starting Engine Test Trace [ID: FINAL_VERIFY_600]..."];
  const log = (msg: string) => {
    console.log(msg);
    diagnosticLogs.push(msg);
  };

  const results: Record<string, { success: boolean; message: string; data?: any }> = {};

  try {
    results.sceneGraph = testSceneGraph(log);
    results.sceneTransitions = testSceneTransitions(log);
    results.dangerPropagation = testDangerSystem(log);
    results.combatLogic = testCombatProbability(log);
    results.signalValidation = testSignalValidation(log);
  } catch (err: any) {
    log(`CRITICAL ERROR: ${err.message}`);
    log(`Stack: ${err.stack}`);
  }

  return { results, diagnosticLogs };
}

function testSceneGraph(log: (msg: string) => void) {
  const options = { 
    theme: "High Fantasy", 
    difficulty: "Balanced" as const, 
    campaignLength: "Medium" as const,
    maxBranchDepth: 3,
    shortcutChance: 0.2 // High chance for testing loops
  };
  const locations = generateSceneGraph(options);
  const keys = Object.keys(locations);
  const startSceneId = keys.find(id => (locations[id].data as any).pathDepth === 0);
  const hasBranches = Object.values(locations).some(l => (l.data as LocationData).sceneType === "BRANCH");

  return {
    success: keys.length >= 10 && !!startSceneId && hasBranches,
    message: `Generated ${keys.length} locations. Branches: ${hasBranches}.`
  };
}

function testSceneTransitions(log: (msg: string) => void) {
  const options = { theme: "High Fantasy", difficulty: "Balanced" as const, campaignLength: "Short" as const, maxBranchDepth: 1 };
  const locations = generateSceneGraph(options);
  const startSceneId = Object.keys(locations).find(id => (locations[id].data as any).pathDepth === 0)!;
  const currentLocData = locations[startSceneId].data as LocationData;
  
  if (!currentLocData.connectedLocationIds || currentLocData.connectedLocationIds.length === 0) {
    return { success: false, message: "No connected locations found for start scene." };
  }

  const createTestState = (turns: number) => {
    const entities = JSON.parse(JSON.stringify(locations));
    (entities[startSceneId].data as LocationData).turnCounter = turns;
    return {
      campaignId: "test",
      entities,
      scene: { location: startSceneId, description: "Start" },
      playerPositions: { "test-user": startSceneId },
      combat: { isActive: false, turnOrder: [], currentTurnIndex: 0, round: 1, enemies: [] },
      activeCombats: {},
      turnOrder: [],
      phase: "PLAYER_INPUT",
      timeOfDay: "Morning",
      campaignSeed: { theme: "test", difficulty: "Balanced", worldTension: 5, worldEvents: [] },
      memories: []
    } as any;
  };

  const targetId = currentLocData.connectedLocationIds[0];
  log(`Testing transition from ${startSceneId} to ${targetId}`);

  // Test 1: Blocked (turnCounter = 1)
  const state1 = createTestState(1);
  const res1 = transitionToScene(state1, "test-user", targetId);
  const blocked = !!res1.error;
  log(`Test 1 (turnCounter=1): error='${res1.error}', message='${res1.message}'`);

  // Test 2: Allowed (turnCounter = 3)
  const state3 = createTestState(3);
  const res3 = transitionToScene(state3, "test-user", targetId);
  const allowed = !res3.error;
  log(`Test 2 (turnCounter=3): error='${res3.error}', message='${res3.message}'`);

  return {
    success: blocked && allowed,
    message: `Enforcement: Blocked=${blocked}, Allowed=${allowed}`
  };
}

function testDangerSystem(log: (msg: string) => void) {
  const options = { theme: "High Fantasy", difficulty: "Balanced" as const, campaignLength: "Short" as const, maxBranchDepth: 1 };
  const locations = generateSceneGraph(options);
  const startSceneId = Object.keys(locations).find(id => (locations[id].data as any).pathDepth === 0)!;

  const entities = JSON.parse(JSON.stringify(locations));
  (entities[startSceneId].data as LocationData).turnCounter = 3;
  (entities[startSceneId].data as LocationData).dangerLevel = 0.5;

  const state = {
    campaignId: "test",
    entities,
    scene: { location: startSceneId, description: "Start" },
    playerPositions: { "test-user": startSceneId },
    activeCombats: {},
    campaignSeed: { theme: "test", difficulty: "Balanced" },
    memories: []
  } as any;

  const neighborId = (entities[startSceneId].data as LocationData).connectedLocationIds[0];
  const initialDanger = (entities[neighborId].data as LocationData).dangerLevel;

  const { newState } = transitionToScene(state, "test-user", neighborId);
  const newDanger = (newState.entities[neighborId].data as LocationData).dangerLevel;

  return {
    success: newDanger > initialDanger,
    message: `Propagated: ${initialDanger.toFixed(2)} -> ${newDanger.toFixed(2)}`
  };
}

function testCombatProbability(log: (msg: string) => void) {
  let hits = 0;
  for(let i=0; i<100; i++) if (checkCombatProbability(0.5).combatTriggered) hits++;
  return { success: hits > 10 && hits < 90, message: `Random distribution: ${hits}/100 hits.` };
}

function testSignalValidation(log: (msg: string) => void) {
  const res = validateSignals({ enemies: [{ name: "A", hp: -1 }] } as any, {} as any);
  return { success: !res.valid, message: "Signal validation working." };
}
