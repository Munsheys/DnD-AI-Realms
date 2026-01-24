import { callOllama } from "./ollamaClient";
import { MODEL_MAP, LLMProvider } from "./modelMap";
import { ActionIntent } from "@/lib/types/game";

export interface IntentClassifierInput {
  playerText: string;
  knownEntities: string[];
  sceneId: string;
}

export interface GranularAction {
  intent: "ATTACK" | "USE_ITEM" | "TALK" | "TRADE" | "MOVE" | "UNKNOWN";
  actionText: string;
  isFlavor: boolean; // TRUE for purely narrative actions like "taunt" or "pull hood"
  targetEntityId?: string;
  reason: string;
  metadata?: {
    tradeType?: "buy" | "sell";
    itemName?: string;
  };
}

export interface IntentClassifierOutput {
  actions: GranularAction[];
  confidence: number;
  _debug?: {
    system: string;
    prompt: string;
    provider?: string;
    model?: string;
  };
}

/**
 * STRICT INTENT CLASSIFIER
 * Follows Master System Prompt 3.1
 * Updated for Multi-Action Decomposition and Flavor vs Mechanic gating.
 */
export async function classifyIntent(
  input: IntentClassifierInput,
  options?: { provider?: LLMProvider; modelOverride?: string }
): Promise<IntentClassifierOutput> {
  const systemPrompt = `
    You are a strict D&D Intent Classifier.
    Your job is to decompose player input into a sequence of granular actions.
    
    [CATEGORIES]
    - ATTACK: Hostile physical or magical action against a target.
    - USE_ITEM: Interacting with an object, drinking a potion, using a tool.
    - TALK: Speaking to an NPC, shouting, or social interaction.
    - TRADE: Buying or selling items with a merchant/NPC.
    - MOVE: Changing location, traveling, or tactical repositioning.
    - UNKNOWN: Ambiguous input.

    [FLAVOR vs MECHANICAL]
    - isFlavor: true if the action is purely narrative/social and does NOT require a mechanical resolution or roll (e.g. "I wink", "I pull my hood", "I say hello", "I taunt them").
    - isFlavor: false if the action is a standard D&D mechanical action that requires a roll or uses a resource (e.g. "I attack", "I hide", "I cast a spell", "I use a grenade", "I run away unnoticed", "I buy a potion").

    [TRADE DETECTION]
    - Use TRADE intent for: "I want to buy...", "I'd like to purchase...", "How much for...", "I want to sell...", "Can I trade..."
    - Extract item name from the request
    - Determine if it's a buy or sell transaction

    [RULES]
    1. Output ONLY valid JSON.
    2. Decompose complex sentences into distinct steps.
    3. Identify "actionText" (brief 2-4 word summary).
    4. Provide "targetEntityId" if a target is matched from [KNOWN ENTITIES].
    5. For TRADE intents, include "metadata" with tradeType and itemName.

    [OUTPUT FORMAT]
    {
      "actions": [
        {
          "intent": "ATTACK | USE_ITEM | TALK | TRADE | MOVE | UNKNOWN",
          "actionText": "...",
          "isFlavor": boolean,
          "targetEntityId": "...",
          "reason": "...",
          "metadata": { "tradeType": "buy|sell", "itemName": "..." } // Only for TRADE
        }
      ],
      "confidence": 0.0-1.0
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
      model: options?.modelOverride || MODEL_MAP.intentClassifier,
      system: systemPrompt,
      prompt: prompt,
      format: "json",
      temperature: 0.1, // High determinism
      provider: options?.provider
    });

    // Robust JSON extraction
    const jsonMatch = result.text.match(/```json\s*([\s\S]*?)\s*```/) || result.text.match(/\{[\s\S]*\}/);
    const jsonText = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : result.text;
    const output: IntentClassifierOutput = JSON.parse(jsonText);

    return {
      ...output,
      _debug: {
        system: systemPrompt,
        prompt: prompt,
        provider: options?.provider || "ollama",
        model: result.model
      }
    };
  } catch (error: any) {
    console.error("[INTENT_CLASSIFIER] Error:", error.message, error.stack);
    return {
      actions: [{
        intent: "UNKNOWN",
        isFlavor: false,
        reason: "Error during classification: " + error.message,
        actionText: input.playerText.slice(0, 30)
      }],
      confidence: 0,
      _debug: {
        system: systemPrompt,
        prompt: prompt,
        provider: options?.provider || "ollama",
        model: "error"
      }
    };
  }
}

/**
 * Maps the strict service intent back to the engine's ActionIntent type
 */
export function mapToEngineIntents(
  serviceOutput: IntentClassifierOutput, 
  characterId: string
): ActionIntent[] {
  const intentMap: Record<string, ActionIntent["intent"]> = {
    "ATTACK": "combat",
    "USE_ITEM": "exploration",
    "TALK": "social",
    "TRADE": "trade",
    "MOVE": "movement",
    "UNKNOWN": "exploration"
  };

  return serviceOutput.actions.map(action => ({
    characterId,
    intent: intentMap[action.intent] || "exploration",
    actionText: action.actionText,
    reason: action.reason,
    targetEntityId: action.targetEntityId,
    isFlavor: action.isFlavor,
    evaluation: action.intent === "TRADE" 
      ? "TRADE_REQUESTED" 
      : (action.isFlavor ? "AUTO_ALLOW" : "REQUIRES_ROLL"),
    metadata: action.metadata
  }));
}
