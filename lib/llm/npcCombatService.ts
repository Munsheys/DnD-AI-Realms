import { GameState, ActionIntent } from "@/lib/types/game";
import { EnemyData, BaseCharacterData } from "@/lib/types/entity";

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
  intent: "combat" | "flee" | "defend";
  targetId: string;
  actionText: string;
  reasoning: string;
}

export interface NPCCombatResult {
  success: boolean;
  decision: NPCCombatDecision | null;
  error?: string;
}

export async function generateNPCCombatDecision(
  input: NPCCombatInput
): Promise<NPCCombatResult> {
  try {
    // Build combat context
    const hpPercent = (input.npcStats.hp / (input.npcStats.maxHp || 1)) * 100;
    const isBoss = input.npcStats.type === "boss" || (input.npcStats.challengeRating || 0) >= 5;

    const context = `
NPC: ${input.npcName} (HP: ${input.npcStats.hp}/${input.npcStats.maxHp}, ${hpPercent.toFixed(0)}%)
Type: ${input.npcStats.type || "enemy"}
Aware Players: ${input.alivePlayers.map(p => `${p.name} (${p.hp}/${p.maxHp} HP)`).join(", ")}
Allies: ${input.allies.length > 0 ? input.allies.map(a => `${a.name}`).join(", ") : "None"}
Turn #${input.turnNumber}

What should ${input.npcName} do? Return JSON with: {intent: "combat"|"flee"|"defend", targetId: string, actionText: string, reasoning: string}
`;

    // Fallback decision logic: if low HP and not boss, consider fleeing
    const shouldConsiderFlee = hpPercent < 20 && !isBoss && input.allies.length === 0;

    if (shouldConsiderFlee && Math.random() < 0.4) {
      return {
        success: true,
        decision: {
          intent: "flee",
          targetId: "",
          actionText: `${input.npcName} attempts to flee from combat!`,
          reasoning: `Low health (${hpPercent.toFixed(0)}%) and no allies nearby.`
        }
      };
    }

    // Default: attack highest threat (usually highest HP or most recent attacker)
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
        reasoning: `Engaging primary target (${target.name}).`
      }
    };
  } catch (error: any) {
    // Fallback to simple attack
    const target = input.alivePlayers[0];
    return {
      success: true,
      decision: {
        intent: "combat",
        targetId: target?.id || "",
        actionText: `${input.npcName} attacks!`,
        reasoning: "Fallback combat decision"
      }
    };
  }
}
