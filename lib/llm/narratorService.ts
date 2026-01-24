import { GameState } from "@/lib/types/game";
import { compilePrompt, EngineDirective } from "@/lib/game/promptEngine";
import { orchestrator } from "./orchestrator";
import { AIChatSignals, validateSignals, SUPPORTED_SCHEMA_VERSION } from "@/lib/types/ai"; 
import { logSignalFailure } from "@/lib/db/logManager";
import { MODEL_MAP } from "@/lib/llm/modelMap";
import { callOllama } from "@/lib/llm/ollamaClient";

export const narratorDeps = {
  callOllama,
  logSignalFailure
};

export interface NarrationResult {
  text: string;
  signals: AIChatSignals;
  error?: "SIGNAL_RETRY_EXHAUSTED" | "INTERNAL_ERROR";
  debug?: {
    model: string;
    tokens: number;
    durationMs: number;
  };
}

/**
 * High-level service for generating validated AI narration.
 */
export async function generateValidatedNarration(
  campaignId: string,
  state: GameState,
  actorId: string,
  engineDirective?: EngineDirective,
  isRetry: boolean = false
): Promise<NarrationResult> {
  const prompt = compilePrompt(state, actorId, engineDirective);
  
  // 4.5 Stability & Cost Safeguard: LLM Call Gating
  if (engineDirective?.payload?.narrationRequired === false) {
    return {
      text: "Turn passed. You wait and observe the surroundings.",
      signals: { schemaVersion: 1 }
    };
  }

  if (engineDirective?.type === "ACTION_REJECTED") {
    return {
      text: engineDirective.payload?.originalError || `Your action was rejected by the engine: ${engineDirective.reason}`,
      signals: { schemaVersion: 1 }
    };
  }

  try {
    // 4.6+ Narration Mode: Describe outcomes after the engine has locked them.
    const systemPrompt = "You are a Dungeon Master narrator. Describe the outcome of the action.";
    const selectedModel = (state.phase === "INTENT_EVALUATION" || !engineDirective)
      ? MODEL_MAP.intentClassifier 
      : MODEL_MAP.worldNarrator;

    const llmResult = await narratorDeps.callOllama({
      model: selectedModel,
      prompt,
      system: systemPrompt
    });
    
    const fullResponse = llmResult.text;
    
    // Extract signals
    const signalMatch = fullResponse.split("__SIGNALS__");
    const narrationText = signalMatch[0].trim();
    
    // 4.6+ Intent Evaluation: Narration may be empty
    if (!narrationText && state.phase !== "INTENT_EVALUATION") {
      console.warn("[NARRATOR] Received empty narration text.");
    }

    let signals: AIChatSignals = { schemaVersion: 1 };
    
    if (signalMatch.length > 1) {
      try {
        signals = JSON.parse(signalMatch[1].trim());
      } catch (e) {
        console.error("[NARRATOR] Failed to parse AI signals JSON.", e);
        if (!isRetry) return generateValidatedNarration(campaignId, state, actorId, { type: "SYSTEM_NOTE", reason: "Invalid JSON in __SIGNALS__ block. Ensure valid JSON." }, true);
      }
    }

    // Validate
    const validation = validateSignals(signals, state);
    if (!validation.valid) {
      console.warn(`[NARRATOR] Signal validation failed. Errors: ${validation.errors.join(", ")}`);
      if (!isRetry) {
        return generateValidatedNarration(
          campaignId,
          state,
          actorId,
          { type: "SYSTEM_NOTE", reason: `Your previous signals were invalid. Errors: ${validation.errors.join(", ")}. Please fix them.` },
          true
        );
      } else {
        await narratorDeps.logSignalFailure({
          campaignId,
          schemaVersion: signals.schemaVersion || 0,
          errorType: "RETRY_EXHAUSTED",
          reason: validation.errors.join(", "),
          signal: signals,
          expectedSchema: { schemaVersion: SUPPORTED_SCHEMA_VERSION },
          diff: validation.diff
        });
        return { text: narrationText, signals, error: "SIGNAL_RETRY_EXHAUSTED" };
      }
    }

    return { 
      text: narrationText, 
      signals,
      debug: {
        model: llmResult.model,
        tokens: llmResult.tokensUsed,
        durationMs: llmResult.durationMs
      }
    };
  } catch (error: any) {
    console.error("[NARRATOR] Error generating narration:", error);
    // Return specific error for debugging
    return {
      text: `The weaves of fate are tangled. (Internal Error: ${error.message})`,
      signals: { schemaVersion: 1 },
      error: "INTERNAL_ERROR"
    };
  }
}
