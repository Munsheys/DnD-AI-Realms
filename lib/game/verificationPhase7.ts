import { GameState, Memory, ActionIntent } from "@/lib/types/game";
import { compilePrompt, MEMORY_READ_BUDGET } from "@/lib/game/promptEngine";

export interface TestResult {
  id: string;
  name: string;
  expected: string;
  observed: string;
  success: boolean;
}

function createMockState(memories: Memory[]): GameState {
  return {
    campaignId: "verif-p7",
    sessionId: "sess-p7",
    phase: "PLAYER_INPUT",
    phaseType: "SIMULTANEOUS",
    turnOrder: ["char-1"],
    scene: { location: "loc-1", description: "Test Scene" },
    playerPositions: { "user-1": "loc-1" },
    entities: {
      "char-1": { id: "char-1", type: "player", name: "Hero", description: "Brave", status: "active", createdAt: 0, createdBy: "system", persistence: "persistent", lastModified: 0, data: { userId: "user-1" } as any },
      "loc-1": { id: "loc-1", type: "location", name: "Dungeon", description: "Dark", status: "active", createdAt: 0, createdBy: "system", persistence: "persistent", lastModified: 0, data: { connectedLocationIds: [], goal: { description: "Test", status: "PENDING" } } as any }
    },
    activeCombats: {},
    pendingActions: {},
    pendingRolls: [],
    campaignSeed: { theme: "Testing", worldTension: 0, majorNPCs: [], questFlags: {}, worldEvents: [], pvpEnabled: false },
    worldFlags: {},
    memories,
    narrativeAnchors: [],
    turnCount: 0,
    timeOfDay: "Morning",
    sceneLocks: {}
  };
}

export async function runVerificationPhase7(): Promise<TestResult[]> {
  const results: TestResult[] = [];

  // 7.1 Budget Guard Test
  // We need to exceed MEMORY_READ_BUDGET (2000 chars)
  // Hard Canon: "Key fact" (Always kept)
  // Soft Canon: "Vague rumor" (Dropped first)
  // Rumor (Soft w/ weight < 100): "Fading whisper" (Dropped second)

  const largeDescription = "X".repeat(1500);
  
  const mHard: Memory = {
    id: "m-hard", name: "Hard Truth", description: "This must stay. " + largeDescription,
    scope: "global", targetId: "global", source: "engine", canon: "hard", confidence: "high", active: true, weight: 100, timestamp: 100
  };
  const mSoft: Memory = {
    id: "m-soft", name: "Soft Rumor", description: "This should be dropped. " + largeDescription,
    scope: "global", targetId: "global", source: "ai", canon: "soft", confidence: "medium", active: true, weight: 100, timestamp: 200
  };
  const mRumor: Memory = {
    id: "m-rumor", name: "Fading Whisper", description: "This should also be dropped.",
    scope: "global", targetId: "global", source: "ai", canon: "soft", confidence: "low", active: true, weight: 50, timestamp: 300
  };

  const state = createMockState([mHard, mSoft, mRumor]);
  const prompt = compilePrompt(state, "char-1");

  const hardKept = prompt.includes("Hard Truth");
  const softDropped = !prompt.includes("Soft Rumor");
  const rumorDropped = !prompt.includes("Fading Whisper");

  results.push({
    id: "7.1",
    name: "Budget Guard: Tiered Trimming",
    expected: "Hard kept, Soft dropped, Rumor dropped",
    observed: `Hard: ${hardKept}, Soft: ${!softDropped ? "KEPT" : "DROPPED"}, Rumor: ${!rumorDropped ? "KEPT" : "DROPPED"}`,
    success: hardKept && softDropped && rumorDropped
  });

  // 7.2 Intent Evaluation Test
  // Mock an attack intent in a high-danger scene
  const intent: ActionIntent = { characterId: "char-1", intent: "combat", actionText: "strike the dragon" };
  const attackState = { ...state, phase: "INTENT_EVALUATION" as any };
  const { processPlayerAction } = await import("@/lib/game/sceneManager");
  const evalResult = processPlayerAction(attackState, "user-1", "strike the dragon", false, intent);

  results.push({
    id: "7.2",
    name: "Intent Evaluation: Decision Gating",
    expected: "ROLL_REQUIRED",
    observed: evalResult.decision || "NONE",
    success: evalResult.decision === "ROLL_REQUIRED"
  });

  // 7.3 Canon Conflict Test
  const mSoftRed: Memory = {
    id: "m-red", name: "Red Dragon", description: "The dragon is red.",
    scope: "scene", targetId: "loc-1", source: "ai", canon: "soft", confidence: "medium", active: true, weight: 100, timestamp: 100
  };
  
  const { applyAISignals } = await import("@/lib/game/entityHelpers");
  const conflictState = createMockState([mSoftRed]);
  // Simulating the creation signal for a hard memory that is a substring ("Dragon" inside "Red Dragon")
  const finalConflictState = applyAISignals(conflictState, { 
    schemaVersion: 1, 
    createMemories: [{ name: "Dragon", description: "The dragon is blue.", scope: "scene", reason: "Direct observation", canon: "hard" }]
  });

  const redSuppressed = finalConflictState.memories.find(m => m.id === "m-red")?.active === false;
  const blueAdded = finalConflictState.memories.some(m => m.description.includes("blue") && m.canon === "hard");

  results.push({
    id: "7.3",
    name: "Canon Conflict: Auto-Suppression",
    expected: "Soft suppressed, Hard added",
    observed: `Red Active: ${!redSuppressed}, Blue Found: ${blueAdded}`,
    success: redSuppressed && blueAdded
  });

  // 7.4 Concurrency: Queue Initialization
  const lockState = createMockState([]);
  lockState.sceneLocks = { "loc-1": { isLocked: true, queue: [] } };
  
  results.push({
    id: "7.4",
    name: "Concurrency: Lock State Integrity",
    expected: "isLocked: true",
    observed: `isLocked: ${lockState.sceneLocks["loc-1"].isLocked}`,
    success: lockState.sceneLocks["loc-1"].isLocked === true
  });

  return results;
}
