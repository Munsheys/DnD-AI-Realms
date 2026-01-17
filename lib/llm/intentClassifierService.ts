import { callOllama } from "./ollamaClient";
import { MODEL_MAP } from "./modelMap";
import { ActionIntent } from "@/lib/types/game";

export interface IntentClassifierInput {
  playerText: string;
  knownEntities: string[];
  sceneId: string;
}

export interface IntentClassifierOutput {
  intent: "ATTACK" | "USE_ITEM" | "TALK" | "MOVE" | "UNKNOWN";
  confidence: number;
  reason: string;
  actionText: string;
  targetEntityId?: string;
  _debug?: {
    system: string;
    prompt: string;
  };
}

/**
 * STRICT INTENT CLASSIFIER
 * Follows Master System Prompt 3.1
 * No narration, no state access beyond minimal context.
 */
export async function classifyIntent(input: IntentClassifierInput): Promise<IntentClassifierOutput> {
  const systemPrompt = `
    You are a strict D&D Intent Classifier.
    Your ONLY job is to categorize player input into structured intent.
    
    [CATEGORIES]
    - ATTACK: Hostile physical or magical action against a target.
    - USE_ITEM: Interacting with an object, drinking a potion, using a tool.
    - TALK: Speaking to an NPC, shouting, or social interaction.
    - MOVE: Changing location, traveling to a new scene, or tactical repositioning.
    - UNKNOWN: Ambiguous input or input that doesn't fit the above.

    [RULES]
    1. Output ONLY valid JSON.
    2. NO narration, NO flavor text.
    3. Identify the "actionText" (a brief 2-4 word summary of the core action).
    4. If a target is mentioned from the [KNOWN ENTITIES] list, provide its "targetEntityId".

    [OUTPUT FORMAT]
    {
      "intent": "ATTACK | USE_ITEM | TALK | MOVE | UNKNOWN",
      "confidence": 0.0-1.0,
      "reason": "Short justification",
      "actionText": "Brief summary of action",
      "targetEntityId": "optional ID if matched"
    }
  `;

  const prompt = `
    [KNOWN ENTITIES]
    ${input.knownEntities.join(", ") || "None"}

    [SCENE ID]
    ${input.sceneId}

    [PLAYER INPUT]
    "${input.playerText}"
  `;

  try {
    const result = await callOllama({
      model: MODEL_MAP.intentClassifier,
      system: systemPrompt,
      prompt: prompt,
      format: "json",
      temperature: 0.1 // High determinism
    });

    const output: IntentClassifierOutput = JSON.parse(result.text);
    return {
      ...output,
      _debug: {
        system: systemPrompt,
        prompt: prompt
      }
    };
  } catch (error: any) {
    console.error("[INTENT_CLASSIFIER] Error:", error.message);
    return {
      intent: "UNKNOWN",
      confidence: 0,
      reason: "Error during classification: " + error.message,
      actionText: input.playerText.slice(0, 30)
    };
  }
}

/**
 * Maps the strict service intent back to the engine's ActionIntent type
 */
export function mapToEngineIntent(
  serviceOutput: IntentClassifierOutput, 
  characterId: string
): ActionIntent {
  const intentMap: Record<string, ActionIntent["intent"]> = {
    "ATTACK": "combat",
    "USE_ITEM": "exploration", // Use item is often multi-purpose
    "TALK": "social",
    "MOVE": "movement",
    "UNKNOWN": "exploration"
  };

  return {
    characterId,
    intent: intentMap[serviceOutput.intent] || "exploration",
    actionText: serviceOutput.actionText,
    reason: serviceOutput.reason,
    targetEntityId: serviceOutput.targetEntityId,
    evaluation: serviceOutput.confidence > 0.7 ? "AUTO_ALLOW" : "REQUIRES_ROLL"
  };
}
