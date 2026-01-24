
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { runUnifiedService, UnifiedExecutionLog } from "../lib/engine/unifiedServiceRunner";
import { GameState } from "../lib/types/game";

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
            startingDangerLevel: 0,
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
  activeCharacterId: "player-1",
  phaseType: "SIMULTANEOUS"
};

async function verifyScenarios() {
  console.log("=== Verifying Engine & AI Service Flows (Ollama) ===\n");

  // Helper to log unified results
  const logUnifiedResult = (scenarioName: string, log: UnifiedExecutionLog) => {
      console.log(`\n[${"=".repeat(60)}]`);
      console.log(`[SCENARIO] ${scenarioName}`);
      console.log(`[${"=".repeat(60)}]`);
      console.log("\n📋 Execution Chain:");
      log.results.forEach((step, index) => {
          const icon = step.status === "SUCCESS" ? "✅" : "❌";
          console.log(`  ${icon} Step ${index + 1}: [${step.serviceId}]`);
          console.log(`     Status: ${step.status} | Duration: ${step.durationMs}ms`);
          if (step.debug?.model) console.log(`     Model: ${step.debug.model}`);
          if (step.debug?.provider) console.log(`     Provider: ${step.debug.provider}`);
      });
      console.log(`\n📊 Total Steps: ${log.results.length}`);
      console.log(`⏱️  Total Time: ${log.results.reduce((sum, r) => sum + r.durationMs, 0)}ms\n`);
      return log;
  };

  // --- SCENARIO A: COMBAT INITIATION ---
  console.log("\n🗡️  SCENARIO A: COMBAT INITIATION (Player Attacks)");
  console.log("Expected Flow: intent-classifier -> Classify as 'combat'");
  console.log("Input: 'I draw my sword and attack the goblin!'");
  
  try {
      const combatLog = await runUnifiedService("intent-classifier", {
          playerInput: "I draw my sword and attack the goblin invader!"
      } as any, mockGameState, { provider: "ollama" });
      
      const result = logUnifiedResult("Combat Attack", combatLog);
      const intentResult = result.finalData.intent;
      
      console.log("🎯 Classified Intent:");
      console.log(JSON.stringify(intentResult?.actions[0], null, 2));

      if (intentResult?.actions[0]?.intent?.toLowerCase().includes("attack") || 
          intentResult?.actions[0]?.intent?.toLowerCase().includes("combat")) {
          console.log("\n✅ PASS: Correctly classified as COMBAT/ATTACK");
      } else {
          console.error("\n❌ FAIL: Misclassified intent");
      }
  } catch (e: any) {
      console.error("\n❌ Scenario A Failed:", e.message);
  }

  // --- SCENARIO B: SOCIAL INTERACTION ---
  console.log("\n\n💬 SCENARIO B: SOCIAL INTERACTION (Player Talks)");
  console.log("Expected Flow: intent-classifier -> rule-interpreter (dependency auto-resolved)");
  console.log("Input: 'I wave at the merchant and ask about potions'");
  
  try {
      const socialLog = await runUnifiedService("rule-interpreter", {
          playerInput: "I wave at the merchant and ask if he has any potions."
      } as any, mockGameState, { provider: "ollama" });

      const result = logUnifiedResult("Social Talk", socialLog);
      
      // Check dependency resolution
      const hasIntent = result.results.some(r => r.serviceId === "intent-classifier");
      const hasRules = result.results.some(r => r.serviceId === "rule-interpreter");
      
      if (hasIntent && hasRules) {
          console.log("✅ PASS: Recursive dependency resolution worked");
          console.log("   ↳ Intent Classifier was auto-invoked before Rule Interpreter");
      } else {
          console.error("❌ FAIL: Missing steps in chain");
          console.log(`   Intent present: ${hasIntent}, Rules present: ${hasRules}`);
      }
      
      console.log("\n🎲 Rule Directive:");
      console.log(JSON.stringify(result.finalData.engineDirective, null, 2));

  } catch (e: any) {
      console.error("\n❌ Scenario B Failed:", e.message);
  }

  // --- SCENARIO C: EXPLORATION (Scene Generation) ---
  console.log("\n\n🗺️  SCENARIO C: EXPLORATION (Generate Scene)");
  console.log("Expected Flow: scene-generator (standalone, no dependencies)");
  console.log("Input: Game state with theme 'Dark Fantasy'");
  
  try {
     const sceneLog = await runUnifiedService("scene-generator", {} as any, mockGameState, { provider: "ollama" });

     const result = logUnifiedResult("Scene Generation", sceneLog);
     
     if (result.finalData.sceneDraft) {
         console.log("✅ PASS: Scene Draft Generated");
         console.log("\n🏰 Generated Scene:");
         console.log(`   Atmosphere: ${result.finalData.sceneDraft.atmosphere}`);
         console.log(`   Description: ${result.finalData.sceneDraft.description?.substring(0, 100)}...`);
         console.log(`   Exits: ${result.finalData.sceneDraft.exits?.join(", ")}`);
     } else {
         console.error("❌ FAIL: No scene draft generated");
     }

  } catch (e: any) {
      console.error("\n❌ Scenario C Failed:", e.message);
  }

  console.log("\n" + "=".repeat(70));
  console.log("🏁 VERIFICATION COMPLETE");
  console.log("=".repeat(70) + "\n");
}

verifyScenarios();
