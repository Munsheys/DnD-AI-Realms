import { callOllama } from "./ollamaClient";
import { MODEL_MAP, LLMProvider } from "./modelMap";
import type { Memory } from "@/lib/types/game";
import { EngineDirective } from "@/lib/game/promptEngine";

export interface WorldNarrationInput {
  actorName: string;
  engineDirective: EngineDirective;
}

export interface WorldNarrationOutput {
  narration: { action: string; resolution: string };
  memoryProposals: any[];
}

function compileWorldNarratorPrompt(gameState: any, input: WorldNarrationInput): string {
  return `
    Narrate the outcome of an action based on engine directives.
    Actor: ${input.actorName}
    Directive: ${JSON.stringify(input.engineDirective)}
    
    Respond in JSON:
    {
      "narration": {
        "action": "What the actor did",
        "resolution": "What happened result"
      },
      "memoryProposals": []
    }
  `;
}


export interface WorldNarratorResult {
  narration: WorldNarrationOutput;
  debug: {
    model: string;
    tokens: number;
    durationMs: number;
    system?: string;
    prompt?: string;
  };
}

export async function generateWorldNarration(
  gameState: any, 
  input: WorldNarrationInput,
  options?: { provider?: LLMProvider; modelOverride?: string }
): Promise<WorldNarratorResult> {
  const prompt = compileWorldNarratorPrompt(gameState, input);
  
  try {
    const response = await callOllama({
      model: options?.modelOverride || MODEL_MAP.worldNarrator,
      prompt,
      system: "You are a World Narrator. Describe outcomes based only on engine directives.",
      provider: options?.provider
    });
    
    const jsonMatch = response.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON found in World Narrator response");
    }

    const output: WorldNarrationOutput = JSON.parse(jsonMatch[0]);
    
    // Enforce max 1 memory proposal
    if (output.memoryProposals && output.memoryProposals.length > 1) {
      console.warn("[WORLD_NARRATOR] Too many memory proposals, keeping only first");
      output.memoryProposals = [output.memoryProposals[0]];
    }
    
    console.log(`[WORLD_NARRATOR] Narrated action for ${input.actorName}`);
    return {
      narration: output,
      debug: {
        model: response.model,
        tokens: response.tokensUsed,
        durationMs: response.durationMs,
        system: "You are a World Narrator. Describe outcomes based only on engine directives.",
        prompt: prompt
      }
    };
    
  } catch (error: any) {
    console.error("[WORLD_NARRATOR] Error:", error.message);
    // Fallback to basic narration
    return {
      narration: {
        narration: { // Fix: nesting was wrong in fallback too
            action: `${input.actorName} attempts an action.`,
            resolution: input.engineDirective.reason || "The outcome is unclear."
        },
        memoryProposals: []
      } as any, // Cast to avoid deep type matching issues with quick fallback
      debug: {
          model: "fallback",
          tokens: 0,
          durationMs: 0
      }
    };
  }
}

/**
 * CRITICAL INVARIANT:
 * This AI receives ONLY approved memories
 * It cannot infer state
 * It can only describe engine-confirmed outcomes
 * It is limited to 1 memory proposal per turn
 */
