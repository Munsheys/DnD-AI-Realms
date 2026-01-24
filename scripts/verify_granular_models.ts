
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { runAIServiceAdapter } from "../lib/llm/aiServiceRunner";
import { GEMINI_MODELS } from "../lib/llm/modelMap";

// Load environment variables manually
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
} else {
    console.warn("No .env.local found");
}

const mockGameState: any = {
  phase: "PLAYER_INPUT",
  turnCount: 1,
  campaignSeed: { theme: "Dark Fantasy" },
  entities: {},
  playerPositions: {},
  activeCombats: {},
  memories: []
};

async function verifyGranularModels() {
  console.log("=== Verifying Granular Gemini Models ===");

  // Test 1: Intent Classifier (Should use FLASH)
  console.log("\n[TEST 1] Intent Classifier (logic-bound)");
  try {
    const result = await runAIServiceAdapter("intent-classifier", {
      playerInput: "I attack the orc with my sword"
    } as any, mockGameState, { provider: "gemini" });
    
    console.log("Provider: Gemini");
    console.log("Expected Model:", GEMINI_MODELS.flash);
    console.log("Actual Model Used:", result._debug?.model);

    if (result._debug?.model === GEMINI_MODELS.flash) {
      console.log("✅ PASS: Correctly used Gemini Flash");
    } else {
      console.error("❌ FAIL: Used wrong model");
    }
  } catch (e: any) {
    console.error("Test 1 Failed:", e.message);
  }

  // Test 2: World Narrator (Should use PRO)
  console.log("\n[TEST 2] World Narrator (creative-bound)");
  try {
    // Mock input structure for world narrator
    const result = await runAIServiceAdapter("world-narrator", {
      sceneDraft: { description: "A dark cavern." },
      entitiesResolved: [{ entity: { name: "Orc" } }]
    } as any, mockGameState, { provider: "gemini" });
    
    console.log("Provider: Gemini");
    console.log("Expected Model:", GEMINI_MODELS.pro);
    console.log("Actual Model Used:", result._debug?.model);

    if (result._debug?.model === GEMINI_MODELS.pro) {
      console.log("✅ PASS: Correctly used Gemini Pro");
    } else {
      console.error("❌ FAIL: Used wrong model");
    }
  } catch (e: any) {
    console.error("Test 2 Failed:", e.message);
  }
}

verifyGranularModels();
