
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { runAIServiceAdapter } from "../lib/llm/aiServiceRunner";
import { runUnifiedService, UnifiedExecutionLog } from "../lib/engine/unifiedServiceRunner";
import { GameState } from "../lib/types/game";
import { EngineSystemId } from "../lib/engine/engineRegistry";
import { AIServiceId } from "../lib/llm/aiServiceRegistry";

// Load environment variables manually
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
} else {
    console.warn("No .env.local found");
}

// Mock Game State
const mockGameState: GameState = {
  id: "test-campaign",
  campaignId: "test-campaign",
  phase: "PLAYER_INPUT",
  turnCount: 1,
  roundCount: 0,
  timeOfDay: "Morning",
  campaignSeed: { theme: "Dark Fantasy", difficulty: "Balanced", pvpEnabled: false },
  entities: {
    "scene-1": {
        id: "scene-1",
        name: "Dark Cavern",
        type: "location",
        data: {
            description: "A damp, dark cavern.",
            difficultyRating: 2,
            dangerLevel: 0,
            isDiscovered: true,
            connectedLocationIds: [],
            features: [],
            turnCounter: 0,
            sceneType: "MAIN_PATH",
            goal: { description: "Survive", status: "PENDING", requiredByEngine: false }
        },
        status: "active",
        lastModified: Date.now()
    } as any,
    "player-1": {
        id: "player-1",
        name: "Hero",
        type: "player",
        data: { userId: "user-1", hp: 10, maxHp: 10 },
        status: "active",
        lastModified: Date.now()
    } as any
  },
  playerPositions: { "user-1": "scene-1" },
  activeCombats: {},
  memories: [],
  scene: { location: "scene-1", description: "A dark cavern." },
  turnOrder: ["player-1"],
  sceneLocks: {},
  activeCharacterId: "player-1"
};

async function verifyScenarios() {
  console.log("=== Verifying Engine & AI Scenarios ===");

  // Helper to log unified results
  const logUnifiedResult = (scenarioName: string, log: UnifiedExecutionLog) => {
      console.log(`\n[SCENARIO] ${scenarioName}`);
      console.log("Execution Chain:");
      log.results.forEach((step, index) => {
          console.log(`  ${index + 1}. [${step.serviceId}] Status: ${step.status} (${step.durationMs}ms)`);
          if (step.debug?.model) console.log(`     Model: ${step.debug.model}`);
      });
      return log;
  };

  // --- SCENARIO A: COMBAT INITIATION ---
  console.log("\n--- SCENARIO A: COMBAT INITIATION (Player Attacks) ---");
  // Expected: intent-classifier ("combat") -> rule-interpreter -> potentially combat-engine (if integrated)
  // Currently UnifiedRunner is pure service orchestration. Combat trigger happens in API route via SceneManager.
  // We will simulate the "intent classification" part via UnifiedRunner to see how it classifies.
  
  try {
      const combatLog = await runUnifiedService("intent-classifier", {
          playerInput: "I draw my sword and attack the goblin invader!"
      }, mockGameState, { provider: "gemini" });
      
      const result = logUnifiedResult("Combat Attack", combatLog);
      const intentResult = result.finalData.intent;
      console.log("Classified Intent:", JSON.stringify(intentResult?.actions[0], null, 2));

      if (intentResult?.actions[0]?.intent === "combat") {
          console.log("✅ PASS: Correctly classified as COMBAT");
      } else {
          console.error("❌ FAIL: Misclassified intent");
      }
  } catch (e: any) {
      console.error("Scenario A Failed:", e.message);
  }

  // --- SCENARIO B: SOCIAL INTERACTION ---
  console.log("\n--- SCENARIO B: SOCIAL INTERACTION (Player Talks) ---");
  try {
      // We'll test 'rule-interpreter' which depends on 'intent-classifier'
      // This verifies the recursive dependency resolution
      const socialLog = await runUnifiedService("rule-interpreter", {
          playerInput: "I wave at the merchant and ask if he has any potions."
      }, mockGameState, { provider: "gemini" });

      const result = logUnifiedResult("Social Talk", socialLog);
      
      // Check dependency resolution
      const hasIntent = result.results.some(r => r.serviceId === "intent-classifier");
      const hasRules = result.results.some(r => r.serviceId === "rule-interpreter");
      
      if (hasIntent && hasRules) {
          console.log("✅ PASS: Recursive dependency resolution worked (Intent -> Rules)");
      } else {
          console.error("❌ FAIL: Missing steps in chain");
      }
      
      console.log("Rule Directive:", JSON.stringify(result.finalData.engineDirective, null, 2));

  } catch (e: any) {
      console.error("Scenario B Failed:", e.message);
  }

  // --- SCENARIO C: EXPLORATION (Scene Generation) ---
  console.log("\n--- SCENARIO C: EXPLORATION (Generate Scene) ---");
  try {
     const sceneLog = await runUnifiedService("scene-generator", {
         // Inputs usually come from previous steps or state, here we provide defaults via state implicitly or checks
         // scene-generator requires nothing but config usually, but let's check inputs
         // It actually doesn't strictly require inputs in the registry, uses defaults.
     } as any, mockGameState, { provider: "gemini" });

     const result = logUnifiedResult("Scene Gen", sceneLog);
     
     if (result.finalData.sceneDraft) {
         console.log("✅ PASS: Scene Draft Generated");
         console.log("Atmosphere:", result.finalData.sceneDraft.atmosphere);
     } else {
         console.error("❌ FAIL: No scene draft");
     }

  } catch (e: any) {
      console.error("Scenario C Failed:", e.message);
  }
}

verifyScenarios();
