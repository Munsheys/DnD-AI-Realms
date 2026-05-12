import { GameState, ActionIntent } from "@/lib/types/game";
import { EnemyData, BaseCharacterData } from "@/lib/types/entity";
import { callOllama } from "./ollamaClient";
import { callGemini } from "./geminiClient";
import { MODEL_MAP, ACTIVE_PROVIDER } from "./modelMap";

export interface NPCCombatInput {
  npcId: string;
  npcStats: EnemyData;
  npcName: string;
  alivePlayers: Array<{ id: string; name: string; hp: number; maxHp: number }>;
  allies: Array<{ id: string; name: string; hp: number }>;
  sceneId: string;
  turnNumber: number;
}

export interface NPCCombatDecision {
  intent: "combat" | "flee" | "defend" | "magic";
  targetId: string;
  actionText: string;
  reasoning: string;
}

export interface NPCCombatResult {
  success: boolean;
  decision: NPCCombatDecision | null;
  error?: string;
}

const NPC_STRATEGY_SYSTEM_PROMPT = `
You are a strategic D&D Combat AI for NPCs. 
Your goal is to make tactical decisions that feel "smart" and true to the NPC's nature.

[NPC DECISION GUIDELINES]
- FOCUS FIRE: Attack the same target as allies if they are low on HP.
- HIGHEST THREAT: Prioritize characters dealing the most damage or casting powerful spells.
- TACTICAL RETREAT (FLEE): Non-boss NPCs with <20% HP and no allies should consider fleeing.
- DEFEND: If an NPC is protecting something or someone, they may choose to defend.
- MAGIC: If the NPC has spells (indicated in context), they can use "magic" intent.
- BOSS BEHAVIOR: Bosses are more aggressive, rarely flee, and may use legendary reasoning for their actions.

[OUTPUT FORMAT]
Return ONLY a valid JSON object:
{
  "intent": "combat" | "flee" | "defend" | "magic",
  "targetId": "string (entity ID of the player)",
  "actionText": "string (brief narrative description of the action)",
  "reasoning": "string (internal logic for why this action was chosen)"
}
`;

export async function generateNPCCombatDecision(
  input: NPCCombatInput
): Promise<NPCCombatResult> {
  const hpPercent = (input.npcStats.hp / (input.npcStats.maxHp || 1)) * 100;
  const isBoss = input.npcStats.threatLevel === "boss" || input.npcStats.level >= 10;

  try {
    const prompt = `
[NPC CONTEXT]
Name: ${input.npcName}
HP: ${input.npcStats.hp}/${input.npcStats.maxHp} (${hpPercent.toFixed(0)}%)
Threat Level: ${input.npcStats.threatLevel || "standard"}
Is Boss: ${isBoss}

[ALIVE PLAYERS]
${input.alivePlayers.map(p => `- ${p.name} (ID: ${p.id}, HP: ${p.hp}/${p.maxHp})`).join("\n")}

[ALLIES]
${input.allies.length > 0 ? input.allies.map(a => `- ${a.name} (ID: ${a.id}, HP: ${a.hp})`).join("\n") : "None"}

[TURN INFO]
Scene: ${input.sceneId}
Turn Number: ${input.turnNumber}

What is the best tactical decision for ${input.npcName}?
`;

    let result;
    if (ACTIVE_PROVIDER === "gemini") {
      result = await callGemini({
        model: MODEL_MAP.npcDecision,
        system: NPC_STRATEGY_SYSTEM_PROMPT,
        prompt: prompt,
        temperature: 0.3,
        format: "json"
      });
    } else {
      result = await callOllama({
        model: MODEL_MAP.npcDecision,
        system: NPC_STRATEGY_SYSTEM_PROMPT,
        prompt: prompt,
        temperature: 0.3,
        format: "json"
      });
    }

    // Extract JSON
    const jsonMatch = result.text.match(/```json\s*([\s\S]*?)\s*```/) || result.text.match(/\{[\s\S]*\}/);
    const jsonText = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : result.text;
    const decision: NPCCombatDecision = JSON.parse(jsonText);

    return {
      success: true,
      decision
    };

  } catch (error: any) {
    console.warn(`[NPC_STRATEGY] AI failed, falling back to heuristics: ${error.message}`);
    
    // Fallback decision logic (Heuristics)
    const shouldConsiderFlee = hpPercent < 20 && !isBoss && input.allies.length === 0;

    if (shouldConsiderFlee && Math.random() < 0.4) {
      return {
        success: true,
        decision: {
          intent: "flee",
          targetId: "",
          actionText: `${input.npcName} attempts to flee from combat!`,
          reasoning: `Low health (${hpPercent.toFixed(0)}%) and no allies nearby (Heuristic Fallback).`
        }
      };
    }

    // Default: attack highest threat (usually highest HP or first player in list)
    const target = input.alivePlayers[0];
    if (!target) {
      return { success: false, decision: null, error: "No valid targets" };
    }

    return {
      success: true,
      decision: {
        intent: "combat",
        targetId: target.id,
        actionText: `${input.npcName} attacks ${target.name}!`,
        reasoning: `Engaging primary target ${target.name} (Heuristic Fallback).`
      }
    };
  }
}
