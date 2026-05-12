import { GameState } from "@/lib/types/game";
import { DamageResult } from "@/lib/types/combat";
import { BaseCharacterData, isEnemyEntity } from "@/lib/types/entity";
import { getEntity, updateEntity } from "./entityHelpers";

/**
 * Applies damage to an entity and handles Death/KO State
 */
export function applyDamage(
  state: GameState,
  targetId: string,
  amount: number,
  type: string
): { newState: GameState; result: DamageResult } {
    let newState = { ...state };
    const target = getEntity(newState, targetId);
    if (!target) throw new Error("Target not found");

    const data = target.data as BaseCharacterData;
    const oldHp = data.hp;
    const newHp = Math.max(0, oldHp - amount);
    
    let isKill = false;
    let isKnockout = false;
    let conditions = data.conditions || [];

    // Death Logic
    if (newHp === 0 && oldHp > 0) {
        if (target.type === "enemy") {
             // Enemies usually die instantly (simplified)
             isKill = true;
             conditions = [...conditions, "dead"];
        } else {
             // Players go Unconscious / Death Saves
             isKnockout = true;
             conditions = [...conditions, "unconscious", "prone"];
        }
    }

    // Update Entity
    const updatedEntity = updateEntity(newState, targetId, {
        data: {
            ...target.data, 
            hp: newHp,
            conditions
        } as any
    });
    
    newState = updatedEntity;

    return {
        newState,
        result: {
            amount,
            type,
            isCrit: false,
            isKill,
            isKnockout,
            targetId,
            attackerId: "unknown", 
            message: `Took ${amount} damage.`
        }
    };
}
