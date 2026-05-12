import { callOllama } from "./ollamaClient";
import { MODEL_MAP, LLMProvider } from "./modelMap";

import { WorldEntity } from "@/lib/types/entity";

export interface RuleInterpreterInput {
  actor: WorldEntity;
  content: string;
  context?: string;
  phaseType: "SIMULTANEOUS" | "PRIORITY";
}

export interface RuleInterpretation {
  decision: "AUTO_ALLOW" | "REQUIRE_ROLL" | "PROPOSE_ENTITY" | "PROPOSE_ACTION" | "DENY";
  reason: string;
  rollType?: string;
  dc?: number;
  isUncertain?: boolean; // NEW: Prompt UI for targeting/parameters
}

// Helper to compile prompt (Restored)
function compileRuleInterpreterPrompt(gameState: any, input: RuleInterpreterInput): string {
  const actorName = input.actor.name;
  return `
    Analyze the following player action for D&D 5e rules compliance.
    Actor: ${actorName}
    Action: "${input.content}"
    Context: ${input.context || "None"}
    Mode: ${input.phaseType}

    Determine:
    1. Is this a feasible action?
    2. Does it require a roll? (Attack, Skill Check, Save)
    3. Is it proposing a new entity or combat maneuver? (e.g. "I look for a sword", "I use a criss-cross pattern")
    4. Is the intent underspecified? (e.g. "I attack" without a target mentioned in a room of multiple enemies). Set "isUncertain": true if targeting or parameters are missing.

    MODE RULES:
    - SIMULTANEOUS (Exploration/Social): Prefer AUTO_ALLOW for feasible flavor actions that don't directly bypass major obstacles or deal damage (e.g., "I sit down", "I look at the moon").
    - PRIORITY (Combat/High Tension): Use strict D&D 5e rules. Most actions (Attack, Search, Hide) require rolls.

    Respond in JSON:
    {
      "decision": "AUTO_ALLOW" | "REQUIRE_ROLL" | "PROPOSE_ENTITY" | "PROPOSE_ACTION" | "DENY",
      "reason": "Brief explanation",
      "rollType": "Ability (Skill)" (if decision is REQUIRE_ROLL),
      "dc": number (if decision is REQUIRE_ROLL),
      "isUncertain": boolean (True if UI needs to show a parameter/targeting popup),
      "proposedAction": { "name": string, "effect": string, "resourceCost": string } (if PROPOSE_ACTION)
    }
  `;
}


// Update return type
export interface RuleInterpretationResult {
  interpretation: RuleInterpretation;
  debug: {
    model: string;
    tokens: number;
    durationMs: number;
    system?: string;
    prompt?: string;
    provider?: string;
  };
}

export async function interpretRules(
  gameState: any, 
  input: RuleInterpreterInput,
  options?: { provider?: LLMProvider; modelOverride?: string }
): Promise<RuleInterpretationResult> {
  const prompt = compileRuleInterpreterPrompt(gameState, input);
  
  try {
    const response = await callOllama({
      model: options?.modelOverride || MODEL_MAP.ruleInterpreter,
      prompt,
      system: "You are a D&D 5e Rule Interpreter. Classify actions into engine-readable JSON decisions.",
      provider: options?.provider
    });
    
    const jsonMatch = response.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON found in Rule Interpreter response");
    }

    const interpretation: RuleInterpretation & { proposedAction?: any } = JSON.parse(jsonMatch[0]); // TODO: Validate with schema
    
    // Validate response
    if (!["AUTO_ALLOW", "REQUIRE_ROLL", "PROPOSE_ENTITY", "PROPOSE_ACTION", "DENY"].includes(interpretation.decision)) {
      throw new Error(`Invalid decision: ${interpretation.decision}`);
    }
    
    if (interpretation.decision === "REQUIRE_ROLL") {
      if (!interpretation.rollType || !interpretation.dc) {
        throw new Error("REQUIRE_ROLL must specify rollType and dc");
      }
    }
    
    console.log(`[RULE_INTERPRETER] Decision: ${interpretation.decision} - ${interpretation.reason}`);
    
    return {
      interpretation,
      debug: {
        model: response.model,
        tokens: response.tokensUsed,
        durationMs: response.durationMs,
        system: "You are a D&D 5e Rule Interpreter. Classify actions into engine-readable JSON decisions.",
        prompt: prompt,
        provider: options?.provider || "ollama"
      }
    };
    
  } catch (error: any) {
    console.error("[RULE_INTERPRETER] Error:", error.message);
    // Fallback to safe default
    return {
      interpretation: {
        decision: "DENY",
        reason: `Rule interpretation failed: ${error.message}`,
        rollType: undefined,
        dc: undefined
      } as RuleInterpretation,
      debug: {
        model: "error",
        tokens: 0,
        durationMs: 0,
        provider: options?.provider || "ollama"
      }
    };
  }
}

/**
 * CRITICAL INVARIANT:
 * This AI receives NO live world state
 * It may only reference the Common Reference DB
 * It cannot narrate outcomes
 * It can only classify actions into engine-readable decisions
 */
