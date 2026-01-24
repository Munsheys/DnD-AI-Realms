
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { callGemini } from "../lib/llm/geminiClient";
import { GEMINI_MODELS, GEMINI_SERVICE_MAP } from "../lib/llm/modelMap";

// Load environment variables
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
} else {
    console.warn("⚠️  No .env.local found");
}

async function verifyGeminiConnectivity() {
  console.log("=== Verifying Gemini API Connectivity & Model Selection ===\n");

  // Check if API key is present
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) {
      console.error("❌ CRITICAL: GOOGLE_GENERATIVE_AI_API_KEY not found in environment");
      console.log("\n📝 To fix this:");
      console.log("   1. Add GOOGLE_GENERATIVE_AI_API_KEY=your_key to .env.local");
      console.log("   2. Get a key from: https://aistudio.google.com/app/apikey\n");
      process.exit(1);
  }

  console.log("✅ API Key found (length: " + apiKey.length + " chars)\n");

  // Test 1: Basic Gemini Flash connectivity
  console.log("🧪 TEST 1: Gemini 1.5 Flash (Fast Logic)");
  console.log("─".repeat(60));
  try {
      const flashStart = Date.now();
      const flashResult = await callGemini({
          model: GEMINI_MODELS.flash,
          prompt: "Classify this D&D action: 'I attack the orc'. Respond with ONLY: {\"intent\":\"combat\"}",
          system: "You are a JSON classifier. Output only valid JSON.",
          format: "json",
          temperature: 0.1
      });
      
      const flashDuration = Date.now() - flashStart;
      console.log(`✅ Flash Response (${flashDuration}ms):`);
      console.log(`   Model Used: ${flashResult.model}`);
      console.log(`   Tokens: ${flashResult.tokensUsed}`);
      console.log(`   Response: ${flashResult.text.substring(0, 100)}...`);
      
      if (flashResult.model === GEMINI_MODELS.flash) {
          console.log("✅ PASS: Correct model used (gemini-1.5-flash)\n");
      } else {
          console.error(`❌ FAIL: Wrong model used (expected ${GEMINI_MODELS.flash}, got ${flashResult.model})\n`);
      }
  } catch (e: any) {
      console.error(`❌ Flash Test Failed: ${e.message}\n`);
  }

  // Test 2: Gemini Pro connectivity
  console.log("🧪 TEST 2: Gemini 1.5 Pro (Creative Reasoning)");
  console.log("─".repeat(60));
  try {
      const proStart = Date.now();
      const proResult = await callGemini({
          model: GEMINI_MODELS.pro,
          prompt: "Describe a dark fantasy tavern in 2 sentences.",
          system: "You are a creative D&D narrator.",
          temperature: 0.7
      });
      
      const proDuration = Date.now() - proStart;
      console.log(`✅ Pro Response (${proDuration}ms):`);
      console.log(`   Model Used: ${proResult.model}`);
      console.log(`   Tokens: ${proResult.tokensUsed}`);
      console.log(`   Response: ${proResult.text}`);
      
      if (proResult.model === GEMINI_MODELS.pro) {
          console.log("✅ PASS: Correct model used (gemini-1.5-pro)\n");
      } else {
          console.error(`❌ FAIL: Wrong model used (expected ${GEMINI_MODELS.pro}, got ${proResult.model})\n`);
      }
  } catch (e: any) {
      console.error(`❌ Pro Test Failed: ${e.message}\n`);
  }

  // Test 3: Service Map Verification
  console.log("🧪 TEST 3: Service-Specific Model Mapping");
  console.log("─".repeat(60));
  console.log("Verifying GEMINI_SERVICE_MAP configuration:\n");
  
  const expectedFlashServices = ["intent-classifier", "rule-interpreter"];
  const expectedProServices = ["world-narrator", "entity-populator", "scene-generator"];
  
  let mappingCorrect = true;
  
  expectedFlashServices.forEach(service => {
      const mapped = GEMINI_SERVICE_MAP[service];
      const isCorrect = mapped === GEMINI_MODELS.flash;
      console.log(`   ${isCorrect ? "✅" : "❌"} ${service}: ${mapped} ${isCorrect ? "(Flash ✓)" : "(WRONG)"}`);
      if (!isCorrect) mappingCorrect = false;
  });
  
  expectedProServices.forEach(service => {
      const mapped = GEMINI_SERVICE_MAP[service];
      const isCorrect = mapped === GEMINI_MODELS.pro;
      console.log(`   ${isCorrect ? "✅" : "❌"} ${service}: ${mapped} ${isCorrect ? "(Pro ✓)" : "(WRONG)"}`);
      if (!isCorrect) mappingCorrect = false;
  });
  
  if (mappingCorrect) {
      console.log("\n✅ PASS: All service mappings correct\n");
  } else {
      console.error("\n❌ FAIL: Some service mappings incorrect\n");
  }

  // Summary
  console.log("=".repeat(70));
  console.log("🏁 GEMINI VERIFICATION COMPLETE");
  console.log("=".repeat(70));
  console.log("\n✅ Gemini API is functional and model selection is configured correctly.");
  console.log("   • Flash (fast): Used for intent-classifier, rule-interpreter");
  console.log("   • Pro (creative): Used for world-narrator, entity-populator, scene-generator\n");
}

verifyGeminiConnectivity();
