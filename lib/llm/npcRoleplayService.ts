import { callOllama } from "./ollamaClient";
import { MODEL_MAP } from "./modelMap";
import type { Memory } from "@/lib/types/game";

import { WorldEntity } from "@/lib/types/entity";

export interface NPCRoleplayInput {
  npcTraits: { name: string; bio: string; voice: string };
  playerInput: string;
  memories: any[]; // Simplified
}

export interface NPCRoleplayOutput {
  dialogue: string;
  emotionalState: string;
  action?: string;
}

function compileNPCRoleplayPrompt(input: NPCRoleplayInput): string {
  return `
    Roleplay as ${input.npcTraits.name}.
    Bio: ${input.npcTraits.bio}
    
    Player says: "${input.playerInput}"
    
    Respond in JSON:
    {
      "dialogue": "Your in-character response",
      "emotionalState": "happy/sad/angry/etc",
      "action": "Optional physical action"
    }
  `;
}


export interface NPCRoleplayResult {
  response: NPCRoleplayOutput;
  debug: {
    model: string;
    tokens: number;
    durationMs: number;
  };
}

export async function generateRoleplayResponse(input: NPCRoleplayInput): Promise<NPCRoleplayResult> {
  const prompt = compileNPCRoleplayPrompt(input);
  
  try {
    const response = await callOllama({
      model: MODEL_MAP.npcRoleplay,
      prompt,
      system: `You are roleplaying as ${input.npcTraits.name}. Stay in character.`
    });
    
    const jsonMatch = response.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON found in NPC Roleplay response");
    }
    const output: NPCRoleplayOutput = JSON.parse(jsonMatch[0]);
    
    return {
      response: output,
      debug: {
        model: response.model,
        tokens: response.tokensUsed,
        durationMs: response.durationMs
      }
    };
    
  } catch (error: any) {
    console.error("[NPC_ROLEPLAY] Error:", error.message);
    // Fallback to generic response
    return {
      response: {
        dialogue: `${input.npcTraits.name} seems confused and doesn't respond.`,
        emotionalState: "confused"
      },
      debug: {
        model: "error",
        tokens: 0,
        durationMs: 0
      }
    };
  }
}

/**
 * CRITICAL INVARIANT:
 * This AI controls dialogue and personality ONLY
 * It cannot narrate world events
 * It cannot resolve combat or rolls
 * It acts strictly from the NPC's memory + traits
 */
