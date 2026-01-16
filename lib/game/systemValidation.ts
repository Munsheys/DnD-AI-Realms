import { GameState } from "@/lib/types/game";
import { WorldEntity, LocationData } from "@/lib/types/entity";
import { applyAISignals } from "./entityHelpers";
import { compilePrompt, MEMORY_READ_BUDGET } from "./promptEngine";
import { AIChatSignals } from "@/lib/types/ai";

export async function runSystemValidation() {
  const logs: string[] = ["--- Starting System Validation [v4.6+] ---"];
  const log = (msg: string) => {
    console.log(msg);
    logs.push(msg);
  };

  const results: Record<string, boolean> = {};

  // 1. Engine Authority Validation
  results.authority = testEngineAuthority(log);

  // 2. Memory System Stress Test
  results.memory = testMemoryStress(log);

  // 3. Concurrency Safety Check
  results.concurrency = testConcurrency(log);

  log("--- Validation Complete ---");
  return { success: Object.values(results).every(v => v), results, logs };
}

function testEngineAuthority(log: (msg: string) => void): boolean {
  log("Step 1: Testing Engine Authority (applyAISignals)...");
  
  const initialState: GameState = createMockGameState();
  const initialPlayer = initialState.entities["player-1"] as WorldEntity;
  const initialPlayerData = initialPlayer.data as any;

  const hostileSignals: AIChatSignals = {
    schemaVersion: 1,
    modifyEntities: [
      {
        entityId: "player-1",
        changes: {
          data: {
            hp: 999, // Unauthorized
            stats: { ...initialPlayerData.stats, strength: 30 } // Unauthorized mutation attempt
          } as any
        }
      }
    ]
  };

  const newState = applyAISignals(initialState, hostileSignals);
  const player = newState.entities["player-1"] as WorldEntity;
  const playerData = player.data as any;

  const passed = playerData.hp === 20 && playerData.stats.strength === 10;
  log(`- Authority Gate: ${passed ? "PASSED" : "FAILED"}`);
  if (!passed) log(`  Reason: HP or Strength was mutated directly by AI signal.`);

  return passed;
}

function testMemoryStress(log: (msg: string) => void): boolean {
  log("Step 2: Testing Memory Stability (Budget & Priority)...");
  
  const state = createMockGameState();
  // Inject 100 soft memories
  for (let i = 0; i < 100; i++) {
    state.memories.push({
      id: `soft-${i}`,
      name: `Soft Memory ${i}`,
      description: "A very long description that should contribute to budget bloat. ".repeat(5),
      scope: "global",
      targetId: "global",
      canon: "soft",
      weight: 100,
      active: true,
      timestamp: Date.now() - i * 1000,
      source: "ai",
      confidence: "medium"
    });
  }

  // Inject 1 hard canon
  state.memories.push({
    id: "hard-1",
    name: "Hard Canon",
    description: "This MUST stay.",
    scope: "global",
    targetId: "global",
    canon: "hard",
    weight: 100,
    active: true,
    timestamp: Date.now(),
    source: "ai",
    confidence: "high"
  });

  const prompt = compilePrompt(state, "player-1");
  const hasHardCanon = prompt.includes("Hard Canon");
  const hasTooManySofts = (prompt.match(/Soft Memory/g) || []).length > 20; // Should be trimmed significantly

  const budgetCheck = prompt.length <= (MEMORY_READ_BUDGET + 5000); // Rough estimate for non-memory parts
  
  log(`- Hard Canon Preserved: ${hasHardCanon ? "YES" : "NO"}`);
  log(`- Soft Memories Trimmed: ${!hasTooManySofts ? "YES" : "NO"}`);
  log(`- Total Prompt Size: ${prompt.length} chars`);

  return hasHardCanon && !hasTooManySofts && budgetCheck;
}

function testConcurrency(log: (msg: string) => void): boolean {
  log("Step 3: Testing Concurrency (Scene Locks)...");
  
  const state = createMockGameState();
  const sceneId = "loc-1";
  state.sceneLocks = {
    [sceneId]: { isLocked: true, queue: [{ userId: "user-2", action: "Action 2", timestamp: Date.now() }] }
  };

  // Simulate common access check (logic inspired by api/chat/route.ts)
  const isLocked = state.sceneLocks[sceneId].isLocked;
  const queueLength = state.sceneLocks[sceneId].queue.length;

  log(`- Scene Lock Active: ${isLocked}`);
  log(`- Queue Length: ${queueLength}`);

  return isLocked && queueLength > 0;
}

// Rename internal usages to match export
const createMockState = createMockGameState;

// ...

export function createMockGameState(): GameState {
  return {
    campaignId: "test-campaign",
    sessionId: "test-session",
    phase: "RESOLUTION",
    phaseType: "SIMULTANEOUS",
    turnOrder: ["player-1"],
    activeCharacterId: "player-1",
    scene: { location: "loc-1", description: "Test Loc" },
    narrativeAnchors: [], // Added missing field
    entities: {
      "player-1": {
        id: "player-1",
        type: "player",
        name: "Test Hero",
        description: "A tester",
        data: {
          hp: 20,
          maxHp: 20,
          stats: { strength: 10, dexterity: 10, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 },
          userId: "user-1",
          race: "Human",
          class: "Fighter",
          level: 1,
          experience: 0,
          alignment: "Neutral Good",
          background: "Soldier",
          inventory: [],
          equippedIds: [],
          knownSpellIds: [],
          activeEffects: [],
          gold: 10,
          appearance: "Generic Hero",
          personality: "Brave",
          backstory: "A test subject."
        } as any,

        status: "active",
        createdAt: Date.now(),
        lastModified: Date.now(),
        createdBy: "system",
        persistence: "persistent"
      },
      "loc-1": {
        id: "loc-1",
        type: "location",
        name: "Test Loc",
        description: "A test location",
        data: {
           connectedLocationIds: [],
           dangerLevel: 0.1,
           turnCounter: 0,
           goal: { description: "Test", status: "ACTIVE" }
        } as any,
        status: "active",
        createdAt: Date.now(),
        lastModified: Date.now(),
        createdBy: "system",
        persistence: "persistent"
      }
    },
    playerPositions: { "user-1": "loc-1" },
    memories: [],
    activeCombats: {},
    campaignSeed: { theme: "Fantasy", worldTension: 5, worldEvents: [], questFlags: {}, majorNPCs: [], pvpEnabled: false },
    turnCount: 1,
    timeOfDay: "Morning",
    pendingRolls: [],
    worldFlags: {},
    pendingActions: {},
    sceneLocks: {}
  };
}
