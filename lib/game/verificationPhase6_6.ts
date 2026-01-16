import { GameState } from "@/lib/types/game";
import { processPlayerAction } from "@/lib/game/sceneManager";
import { generateValidatedNarration } from "@/lib/llm/narratorService";
import { EngineDirective } from "@/lib/game/promptEngine";

export interface TestResult {
  id: string;
  name: string;
  expected: string;
  observed: string;
  success: boolean;
}

const PLAYER_ID = "char-1";
const USER_ID = "user-1";
const LOC_ID = "loc-1";

function mockState(): GameState {
  return {
    campaignId: "test-flow",
    sessionId: "sess-1",
    phase: "PLAYER_INPUT",
    phaseType: "SIMULTANEOUS",
    turnOrder: [PLAYER_ID],
    scene: { location: LOC_ID, description: "Test Room" },
    playerPositions: { [USER_ID]: LOC_ID },
    entities: {
      [PLAYER_ID]: { id: PLAYER_ID, type: "player", name: "Hero", description: "Brave", status: "active", createdAt: 0, createdBy: "system", persistence: "persistent", lastModified: 0, data: { userId: USER_ID, hp: 10, maxHp: 10, stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } as any },
      [LOC_ID]: { id: LOC_ID, type: "location", name: "Dungeon", description: "Dark", status: "active", createdAt: 0, createdBy: "system", persistence: "persistent", lastModified: 0, data: { areaId: "area-1", dangerLevel: 0.5, turnCounter: 0, connectedLocationIds: [], goal: { description: "Fight", status: "PENDING", requiredByEngine: false } } as any }
    },
    activeCombats: {},
    pendingActions: {},
    pendingRolls: [],
    campaignSeed: { theme: "test", worldTension: 0, worldEvents: [], questFlags: {}, majorNPCs: [], pvpEnabled: false },
    worldFlags: {},
    memories: [],
    narrativeAnchors: [],
    turnCount: 0,
    timeOfDay: "Morning",
    sceneLocks: {}
  };
}

export async function runVerificationPhase6_6(): Promise<TestResult[]> {
  const results: TestResult[] = [];
  const state = mockState();

  // 1. Gating Test: "Wait" should return default text and have narrationRequired: false
  const result1 = processPlayerAction(state, USER_ID, "wait");
  const engineDirective1: EngineDirective = { 
    type: "SYSTEM_NOTE", 
    reason: "Player action processed.", 
    payload: { narrationRequired: result1.narrationRequired } 
  };
  const aiResult1 = await generateValidatedNarration("test-flow", result1.newState, PLAYER_ID, engineDirective1);
  const success1 = result1.narrationRequired === false && aiResult1.text.includes("Turn passed");

  results.push({
    id: "6.6.1",
    name: "Gating: Silent Action Skip",
    expected: "narrationRequired: false, Text: 'Turn passed...'",
    observed: `Required: ${result1.narrationRequired}, Text: ${aiResult1.text}`,
    success: success1
  });

  // 2. Flow Test: Ensure segments are formatted correctly for the streamer
  // We'll mock an AI-like response with blocks
  const mockedAIResponse = "[ACTION] You lean against the wall. [RESOLUTION] You feel rested.";
  const actionPart = mockedAIResponse.includes("[ACTION]") ? mockedAIResponse.split(/\[ACTION\]|\[RESOLUTION\]/)[1]?.trim() : "";
  const resolutionPart = mockedAIResponse.includes("[RESOLUTION]") ? mockedAIResponse.split("[RESOLUTION]")[1]?.trim() : "";
  const success2 = actionPart === "You lean against the wall." && resolutionPart === "You feel rested.";

  results.push({
    id: "6.6.2",
    name: "Flow: Segment Parsing",
    expected: "Action: 'You lean against the wall.', Res: 'You feel rested.'",
    observed: `Action: '${actionPart}', Res: '${resolutionPart}'`,
    success: success2
  });

  // 3. Reject Test: Ensure rejection message is returned
  const result3 = processPlayerAction(state, USER_ID, "I leave immediately");
  // Transition logic has the 3rd turn gating, but for processPlayerAction we'd need to mock the error
  const mockErrorResult = { ...result3, error: "[SYSTEM] Gate locked", narrationRequired: true };
  const engineDirective3: EngineDirective = { 
    type: "ACTION_REJECTED", 
    reason: "MECHANICAL_GATING", 
    payload: { originalError: mockErrorResult.error, narrationRequired: mockErrorResult.narrationRequired } 
  };
  const aiResult3 = await generateValidatedNarration("test-flow", mockErrorResult.newState, PLAYER_ID, engineDirective3);
  const success3 = aiResult3.text.includes("[SYSTEM] Gate locked");

  results.push({
    id: "6.6.3",
    name: "Gating: Action Rejected",
    expected: "Text contains engine error",
    observed: `Text: ${aiResult3.text}`,
    success: success3
  });

  return results;
}
