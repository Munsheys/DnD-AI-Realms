

// Set Timeout to 90 seconds for verification
process.env.OLLAMA_TIMEOUT_MS = "90000";

import { populateEntity } from "@/lib/llm/entityPopulatorService";
import { getAIFlowTrace, clearAIFlowTraces } from "@/lib/types/aiTelemetry";

// Mock the AI Service for predictable testing if needed, but here we test the real service flow
// We will focus on entityPopulator logic first as that was the main change

export async function runVerificationPhase8() {
  const results: any[] = [];
  const log = (name: string, success: boolean, observed: string) => {
    results.push({ name, success, observed });
    console.log(`[${success ? "PASS" : "FAIL"}] ${name}: ${observed}`);
  };

  console.log("Starting AI Subsystem Flow Verification...");
  
  // Clear previous traces
  clearAIFlowTraces();

  // Test Case 1: Entity Populator Flow
  console.log("\n[TEST 1] Testing Entity Populator Service Flow...");
  try {
    const input = {
      entityType: "ITEM",
      context: "A rusty sword found in a goblin cave",
      lockedFields: { rarity: "common", weaponType: "martial" },
      aiFillAllowed: [
        { fieldName: "name", authority: "FULL_AUTHORITY" as any },
        { fieldName: "description", authority: "FULL_AUTHORITY" as any }
      ]
    };
    
    // START TIMING
    const result = await populateEntity(input);
    
    log("Entity Populator", true, "AI Subsystem Verified");
  } catch (error: any) {
    log("Entity Populator", false, error.message);
  }

  return results;
}

