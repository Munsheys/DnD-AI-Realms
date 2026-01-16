import { callOllama } from "./ollamaClient";
import { MODEL_MAP } from "./modelMap";

// ... [Interfaces stay same] ...

export interface CombatNarrationInput {
  combatResult: {
    attacker: string;
    target: string;
    outcome: "hit" | "miss" | "crit";
    damage?: number;
    weapon?: string;
  };
}

export interface CombatNarrationOutput {
  narration: string;
}

export interface CombatNarratorResult {
  narration: CombatNarrationOutput;
  debug: {
    model: string;
    tokens: number;
    durationMs: number;
  };
}

function compileCombatNarratorPrompt(gameState: any, input: CombatNarrationInput): string {
  return `
    Describe this combat event cinematically.
    Attacker: ${input.combatResult.attacker}
    Target: ${input.combatResult.target}
    Action: Attack with ${input.combatResult.weapon || "basic attack"}
    Outcome: ${input.combatResult.outcome}
    Damage: ${input.combatResult.damage || 0}
    
    Keep it brief (under 2 sentences).
    Respond in JSON: { "narration": "..." }
  `;
}

export async function generateCombatNarration(gameState: any, input: CombatNarrationInput): Promise<CombatNarratorResult> {
  const prompt = compileCombatNarratorPrompt(gameState, input);
  
  try {
    const response = await callOllama({
      model: MODEL_MAP.combatNarrator,
      prompt,
      system: "You are a Combat Narrator. Describe combat cinematically without changing outcomes."
    });
    
    const jsonMatch = response.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON found in Combat Narrator response");
    }
    const output: CombatNarrationOutput = JSON.parse(jsonMatch[0]);
    return {
      narration: output,
      debug: {
        model: response.model,
        tokens: response.tokensUsed,
        durationMs: response.durationMs
      }
    };
    
  } catch (error: any) {
    console.error("[COMBAT_NARRATOR] Error:", error.message);
    // Fallback to mechanical description
    const { combatResult } = input;
    return {
      narration: {
        narration: `${combatResult.attacker} ${combatResult.outcome === "hit" ? "hits" : "misses"} ${combatResult.target}${combatResult.damage ? ` for ${combatResult.damage} damage` : ""}.`
      },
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
 * This AI receives ONLY engine-resolved combat results
 * It cannot calculate damage
 * It cannot select targets
 * It cannot change outcomes
 * It can only describe what the engine already decided
 */
