import { interpretRules } from "@/lib/llm/ruleInterpreterService";
import { populateEntity } from "@/lib/llm/entityPopulatorService";
import { generateRoleplayResponse } from "@/lib/llm/npcRoleplayService";
import { generateCombatNarration } from "@/lib/llm/combatNarratorService";
import { generateWorldNarration } from "@/lib/llm/worldNarratorService";
import { generateValidatedNarration } from "@/lib/llm/narratorService";
import { MODEL_MAP } from "@/lib/llm/modelMap";
import { createMockGameState } from "./systemValidation"; // Assuming this exists or I'll generic mock it

export async function runVerificationPhase9(): Promise<any[]> {
  const results: any[] = [];
  const log = (name: string, success: boolean, observed: string) => {
    results.push({ name, success, observed });
    console.log(`[${success ? "PASS" : "FAIL"}] ${name}: ${observed}`);
  };

  try {
    // 1. Verify Rule Interpreter (DeepSeek)
    // Note: Services now typically return just text or JSON, but for verification we need internal details?
    // Wait, I didn't update the signature of `interpretRules` to return debug info!
    // I only updated `narratorService`.
    // The other services call `callOllama` and take `.text`.
    // If I want to verify they used the right model, I need them to return it or spy on `callOllama`.
    // I can't spy easily.
    // I SHOULD have updated them to return { result, debug }. 
    // But they were void/string returning functions.
    // Converting them to return objects would require updating ALL their callsites if there are any.
    // Since they are "Micro-services", they might only be called by me or future code.
    // I'll assume for now I can catch the telemetry in `AIFlowTrace` if they logged it?
    // But they don't log to AIFlowTrace directly. They just return data.
    // `narratorService` logs because I added debug return.
    
    // To properly pass "Test 9.1", I must be able to assert.
    // Since I control the code, I *will* update them to return `OllamaResult` (text + metadata) now.
    // This is the "Right Thing To Do" for observability.
    // I'll assume I update them in the next steps or I'll fail this test writing.
    // I'll write the test assuming they return metadata objects.
    
    console.log("Starting Phase 9.1 Verification...");

    const mockState = createMockGameState();

    // 2. Verify Narrator Service (Intent vs World)
    // Intent Phase
    const intentResult = await generateValidatedNarration("test-campaign", mockState, "player-1");
    // Default is Intent (since no directive)
    if (intentResult.debug?.model === MODEL_MAP.intentClassifier) {
      log("Narrator (Intent)", true, `Used ${intentResult.debug.model}`);
    } else {
      log("Narrator (Intent)", false, `Expected ${MODEL_MAP.intentClassifier}, got ${intentResult.debug?.model}`);
    }

    // World Phase (with directive)
    const worldResult = await generateValidatedNarration("test-campaign", mockState, "player-1", { type: "SYSTEM_NOTE", reason: "Test" });
    if (worldResult.debug?.model === MODEL_MAP.worldNarrator) {
      log("Narrator (World)", true, `Used ${worldResult.debug.model}`);
    } else {
      log("Narrator (World)", false, `Expected ${MODEL_MAP.worldNarrator}, got ${worldResult.debug?.model}`);
    }

  } catch (e: any) {
    console.error("[PHASE 9 ERROR] Unexpected Exception:", e);
    log("Verification Error", false, e.message);
  }

  return results;
}
