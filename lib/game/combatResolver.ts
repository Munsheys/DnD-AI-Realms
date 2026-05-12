
import { GameState, ActionIntent } from "@/lib/types/game";
import { 
  WorldEntity, 
  CharacterStats, 
  BaseCharacterData,
  EnemyData,
  SpellData,
  isPlayerEntity,
  isNPCEntity,
  isEnemyEntity,
  isSpellEntity
} from "@/lib/types/entity";
import { getEntity, updateEntity } from "./entityHelpers";
import { CombatResolutionResult, DamageResult } from "@/lib/types/combat";
import { rollDice } from "./diceEngine";
import { applyEffect } from "./effectSystem";
import { applyDamage } from "./damageResolver";

/**
 * Resolves a high-level combat action (Attack, Cast, Flee, etc.)
 */
export function resolveCombatAction(
  state: GameState,
  attackerId: string,
  targetId: string | null, // Can be null for Dash/Flee
  intent: ActionIntent
): { newState: GameState; result: CombatResolutionResult } {
  
  if (intent.intent === "combat") {
    // Determine if it's a weapon attack or spell
    // Simplified: Assume melee weapon attack for now unless specified
    return resolveAttack(state, attackerId, targetId!);
  }

  if (intent.intent === "magic") {
    return resolveSpellCast(state, attackerId, targetId, intent);
  }

  if (intent.intent === "flee") {
      return resolveFlee(state, attackerId); 
  }

  if (intent.intent === "social") {
      return resolveSocialCombat(state, attackerId, targetId, intent);
  }
  
  // Handlers for other types (Dash, Disengage) can be added here
  
  return {
    newState: state,
    result: {
      success: false,
      message: `Action '${intent.intent}' not yet supported in combat.`,
      actionType: "USE_ITEM", // Fallback
      combatEnded: false
    }
  };
}

/**
 * Resolves an attempt to flee combat
 */
function resolveFlee(
    state: GameState,
    runnerId: string
): { newState: GameState; result: CombatResolutionResult } {
    const runner = getEntity(state, runnerId);
    if (!runner) throw new Error("Runner not found");
    
    // Simple Mechanic: Athletics/Acrobatics Check vs DC 12 + Danger Level * 10
    // Simplified: Flat DC 15 for now
    const runnerData = runner.data as BaseCharacterData;
    const dexMod = Math.floor((runnerData.stats.dex - 10) / 2);
    
    // Roll
    const roll = rollDice(20) + dexMod;
    const DC = 15; // TODO: Difficulty based on enemy
    

    
    if (roll >= DC) {
        // Success: Remove from combat
        let sceneId = "global";
        if (runner.type === "player") {
             sceneId = state.playerPositions[(runner.data as any).userId] || "global";
        } else if (runner.type === "npc" || runner.type === "enemy") {
             sceneId = (runner.data as any).locationId || "global";
        }

        const combat = state.activeCombats[sceneId];
        let newState = { ...state };
        
        if (combat) {
            newState = {
                ...state,
                activeCombats: {
                    ...state.activeCombats,
                    [sceneId]: {
                        ...combat,
                        turnOrder: combat.turnOrder.filter(id => id !== runnerId)
                    }
                }
            };
        }
        
        const termination = checkCombatTermination(newState, sceneId);
        
        return {
            newState,
            result: {
                success: true,
                message: `Escaped combat! (Rolled ${roll} vs DC ${DC})`,
                actionType: "FLEE",
                combatEnded: termination.combatEnded,
                endReason: "FLED"
            }
        };
    }
    
    return {
        newState: state,
        result: {
            success: false,
            message: `Failed to escape! (Rolled ${roll} vs DC ${DC})`,
            actionType: "FLEE",
            combatEnded: false
        }
    };
}

/**
 * Resolves a social attempt to end combat (Surrender/Intimidate)
 */
function resolveSocialCombat(
    state: GameState,
    speakerId: string,
    targetId: string | null,
    intent: ActionIntent
): { newState: GameState; result: CombatResolutionResult } {
     const speaker = getEntity(state, speakerId);
     if (!speaker) throw new Error("Speaker not found");
     
     const speakerData = speaker.data as BaseCharacterData;
     const chaMod = Math.floor((speakerData.stats.cha - 10) / 2);
     
     // Roll
     const roll = rollDice(20) + chaMod;
     const DC = 15; // Hard difficulty
     
     if (roll >= DC) {
         // Success: Enemies surrender
         // Mark all enemies as "neutral" status or something? 
         // For now, we terminate combat with VICTORY (Diplomatic)
         
         let sceneId = "global";
         if (speaker.type === "player") {
              sceneId = state.playerPositions[(speaker.data as any).userId] || "global";
         } else {
              sceneId = (speaker.data as any).locationId || "global";
         }

         const newState = {
             ...state,
             activeCombats: {
                 ...state.activeCombats,
                 [sceneId]: {
                     ...state.activeCombats[sceneId]!,
                     isActive: false // Force end
                 }
             }
         };
         
         return {
             newState,
             result: {
                 success: true,
                 message: `Persuasion successful! The fighting stops. (Rolled ${roll} vs DC ${DC})`,
                 actionType: "SOCIAL",
                 combatEnded: true,
                 endReason: "VICTORY" // Or SURRENDER?
             }
         };
     }
     
     return {
         newState: state,
         result: {
             success: false,
             message: `They ignore your words and fight on! (Rolled ${roll} vs DC ${DC})`,
             actionType: "SOCIAL",
             combatEnded: false
         }
     };
}

/**
 * Resolves a standard weapon attack
 */
function resolveAttack(
  state: GameState,
  attackerId: string,
  targetId: string
): { newState: GameState; result: CombatResolutionResult } {
  let newState = { ...state };
  const attacker = getEntity(newState, attackerId);
  const target = getEntity(newState, targetId);

  if (!attacker || !target) {
     return { 
         newState, 
         result: { success: false, message: "Invalid target or attacker.", actionType: "ATTACK", combatEnded: false } 
     };
  }

  const attackerData = attacker.data as BaseCharacterData;
  const targetData = target.data as BaseCharacterData | EnemyData;

  // 1. Roll to Hit
  // Simplified: Default to Strength for now
  const strMod = Math.floor((attackerData.stats.str - 10) / 2);
  const profBonus = Math.ceil(attackerData.level / 4) + 1; // Approx
  
  const d20 = rollDice(20);
  const hitRoll = d20 + strMod + profBonus;
  
  // Calculate Target AC
  const ac = (targetData as any).ac || (10 + Math.floor(((targetData as any).stats?.dex || 10 - 10) / 2));

  if (hitRoll < ac && d20 !== 20) {
      return {
          newState,
          result: {
              success: false,
              message: `Attack missed! (Rolled ${hitRoll} vs AC ${ac})`,
              actionType: "ATTACK",
              combatEnded: false
          }
      };
  }

  // 2. Roll Damage
  const isCrit = d20 === 20;
  const numDice = isCrit ? 2 : 1;
  let damageRoll = 0;
  for (let i = 0; i < numDice; i++) { 
    damageRoll += rollDice(8);
  }
  damageRoll += strMod;
  
  // 3. Create & Apply Effect
  const attackEffect: any = { // Using any temporarily to bypass strict EffectData vs explicit Omit construction if needed
      name: "Weapon Attack",
      sourceId: attackerId,
      targetId: targetId,
      components: [
          {
              effectType: "damage",
              subtype: "slashing", // Simplified
              amount: damageRoll,
              isInstant: true,
              isOverTime: false
          }
      ]
  };
  
  const effectResult = applyEffect(newState, attackEffect);
  newState = effectResult.newState;

  // 4. Check Combat Termination
  const attackerLoc = attacker.type === "player" 
      ? newState.playerPositions[(attacker.data as any).userId] 
      : (attacker.data as any).locationId;
      
  const termination = checkCombatTermination(newState, attackerLoc || "global");
  
  // Reconstruct Message from Effect Results
  let message = `Attack hits! (Rolled ${hitRoll}). ${effectResult.results.join(" ")}`;
  if (isCrit) message = `CRITICAL HIT! ` + message;

  // We need to parse the state to see if it was a kill, since applyEffect is generic
  // Optimization: check target status directly
  const updatedTarget = getEntity(newState, targetId);
  const isKill = updatedTarget?.status === "destroyed";
  const isKnockout = (updatedTarget?.data as any)?.conditions?.includes("unconscious");

  if (isKill) message += ` The target falls violently!`;
  else if (isKnockout) message += ` The target falls unconscious!`;

  return {
      newState,
      result: {
          success: true,
          message,
          actionType: "ATTACK",
          // damageResults: [damageResult.result], // Deprecated or mapped from effect results
          damageResults: [],
          combatEnded: termination.combatEnded,
          endReason: termination.reason
      }
  };
}

/**
 * Resolves a spell cast action
 */
function resolveSpellCast(
    state: GameState,
    casterId: string,
    targetId: string | null,
    intent: ActionIntent
): { newState: GameState; result: CombatResolutionResult } {
    let newState = { ...state };
    const caster = getEntity(newState, casterId);
    if (!caster) throw new Error("Caster not found");

    const casterData = caster.data as BaseCharacterData;
    
    // 1. Identify Spell
    // If targetId was passed as a spell name (common in early AI mocks) or suggestedSpell name
    const spellQuery = intent.suggestedSpell?.name || intent.actionText;
    const spell = Object.values(newState.entities).find(e => 
        isSpellEntity(e) && (e.name.toLowerCase() === spellQuery.toLowerCase() || e.id === intent.suggestedSpell?.id)
    );

    if (!spell || !isSpellEntity(spell)) {
        return {
            newState,
            result: {
                success: false,
                message: `Spell '${spellQuery}' not found or not prepared.`,
                actionType: "CAST",
                combatEnded: false
            }
        };
    }

    const spellData = spell.data as SpellData;

    // 2. Resource Gating
    if (spellData.level > 0) {
        // Check if caster has resources entity
        const resourcesId = (casterData as any).resourcesId;
        const resources = resourcesId ? getEntity(newState, resourcesId) : null;
        
        if (resources && resources.type === "resources") {
            const resData = resources.data as any;
            const availableSlots = resData.spellSlots[spellData.level]?.current || 0;
            
            if (availableSlots <= 0) {
                return {
                    newState,
                    result: {
                        success: false,
                        message: `No level ${spellData.level} spell slots remaining!`,
                        actionType: "CAST",
                        combatEnded: false
                    }
                };
            }
            
            // Consume Slot
            newState = updateEntity(newState, resourcesId, {
                data: {
                    ...resData,
                    spellSlots: {
                        ...resData.spellSlots,
                        [spellData.level]: { ...resData.spellSlots[spellData.level], current: availableSlots - 1 }
                    }
                } as any
            });
        }
    }

    // 3. Resolve Mechanics (Attack vs Save)
    let isHit = true;
    let message = `${caster.name} casts ${spell.name}. `;
    const calculationTexts: string[] = [];

    // Spellcasting Modifier (Use highest mental stat)
    const castingMod = Math.max(
        Math.floor((casterData.stats.int - 10) / 2),
        Math.floor((casterData.stats.wis - 10) / 2),
        Math.floor((casterData.stats.cha - 10) / 2)
    );
    const profBonus = Math.ceil(casterData.level / 4) + 1;

    if (spellData.savingThrow && targetId) {
        const target = getEntity(newState, targetId);
        if (target) {
            const targetData = target.data as BaseCharacterData;
            const saveDC = 8 + profBonus + castingMod;
            const targetMod = Math.floor((targetData.stats[spellData.savingThrow.ability] - 10) / 2);
            const saveRoll = rollDice(20) + targetMod;
            
            calculationTexts.push(`Save: DC ${saveDC} vs Roll ${saveRoll}`);
            
            if (saveRoll >= saveDC) {
                isHit = false;
                message += `${target.name} saved against the effect!`;
            } else {
                message += `${target.name} failed their save!`;
            }
        }
    } else if (targetId) {
        // Assume attack roll for non-save targeted spells
        const target = getEntity(newState, targetId);
        if (target) {
            const targetData = target.data as BaseCharacterData | EnemyData;
            const d20 = rollDice(20);
            const attackRoll = d20 + castingMod + profBonus;
            const ac = (targetData as any).ac || (10 + Math.floor(((targetData as any).stats?.dex || 10 - 10) / 2));
            
            calculationTexts.push(`Attack: ${attackRoll} vs AC ${ac}`);
            
            if (attackRoll < ac && d20 !== 20) {
                isHit = false;
                message += `The spell missed!`;
            } else {
                message += `The spell hits!`;
            }
        }
    }

    // 4. Apply Effects
    if (isHit && targetId) {
        // Parse damage string "1d10"
        let damageAmount = 0;
        if (spellData.damage) {
            const [count, sides] = spellData.damage.toLowerCase().split('d').map(Number);
            for (let i = 0; i < count; i++) damageAmount += rollDice(sides || 6);
        }

        const spellEffect: any = {
            name: spell.name,
            sourceId: casterId,
            targetId: targetId,
            components: [
                {
                    effectType: damageAmount > 0 ? (spellData.school === "evocation" && spell.name.includes("Cure") ? "heal" : "damage") : "condition",
                    subtype: damageAmount > 0 ? "force" : (spellData.savingThrow?.effect || "magical"),
                    amount: damageAmount,
                    isInstant: spellData.duration === "instant",
                    isOverTime: spellData.duration !== "instant",
                    duration: typeof spellData.duration === "number" ? spellData.duration : undefined
                }
            ]
        };

        // Specialized heal detection
        if (spell.name.toLowerCase().includes("cure") || spell.name.toLowerCase().includes("heal")) {
            spellEffect.components[0].effectType = "heal";
        }

        const effectResult = applyEffect(newState, spellEffect);
        newState = effectResult.newState;
        message += ` ${effectResult.results.join(" ")}`;
    }

    const attackerLoc = caster.type === "player" 
        ? newState.playerPositions[(caster.data as any).userId] 
        : (caster.data as any).locationId;
        
    const termination = checkCombatTermination(newState, attackerLoc || "global");

    return {
        newState,
        result: {
            success: true,
            message: `[CALCULATION] ${calculationTexts.join(", ")}\n\n${message}`,
            actionType: "CAST",
            combatEnded: termination.combatEnded,
            endReason: termination.reason
        }
    };
}

/**
 * DELETED: Moved to damageResolver.ts
 */

/**
 * Checks if combat should end (all enemies dead OR player fled)
 */
export function checkCombatTermination(
    state: GameState, 
    sceneId: string
): { combatEnded: boolean; reason?: "VICTORY" | "DEFEAT" } {
    const combat = state.activeCombats[sceneId];
    if (!combat || !combat.isActive) return { combatEnded: true }; // Already over

    const enemies = combat.enemyIds.map(id => state.entities[id]).filter(e => e && e.status !== "destroyed" && (e.data as any).hp > 0);
    const players = combat.turnOrder.map(id => state.entities[id]).filter(e => e && e.type === "player" && (e.data as any).hp > 0);

    if (enemies.length === 0) {
        return { combatEnded: true, reason: "VICTORY" };
    }
    
    if (players.length === 0) {
        // Technically TPK
        return { combatEnded: true, reason: "DEFEAT" };
    }

    return { combatEnded: false };
}
