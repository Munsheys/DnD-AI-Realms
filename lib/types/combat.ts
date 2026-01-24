
export type CombatActionType = 
  | "ATTACK" 
  | "CAST" 
  | "DASH" 
  | "DISENGAGE" 
  | "FLEE" 
  | "SOCIAL"
  | "USE_ITEM";

export interface DamageResult {
  amount: number;
  type: string;
  isCrit: boolean;
  isKill: boolean;
  isKnockout: boolean;
  targetId: string;
  attackerId: string;
  message: string;
}

export interface CombatResolutionResult {
  success: boolean;
  message: string;
  damageResults?: DamageResult[];
  actionType: CombatActionType;
  combatEnded: boolean;
  endReason?: "VICTORY" | "DEFEAT" | "FLED" | "SURRENDER";
}
