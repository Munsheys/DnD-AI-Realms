
import { GameState } from "@/lib/types/game";
import { EffectData, EffectComponent, WorldEntity, BaseCharacterData, ConditionType } from "@/lib/types/entity";
import { getEntity, updateEntity } from "./entityHelpers";
import { applyDamage } from "./damageResolver";

// Basic ID generator for effects
const generateEffectId = () => `effect-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

/**
 * Applies an Effect to a target.
 * - Resolves Instant components immediately.
 * - Registers OverTime components as persistent Effect entities.
 */
export function applyEffect(
  state: GameState,
  effectData: Omit<EffectData, "id"> & { id?: string }
): { newState: GameState; results: string[] } {
  let newState = { ...state };
  const results: string[] = [];
  const targetId = effectData.targetId;
  const target = getEntity(newState, targetId);

  if (!target) return { newState, results: ["Target not found"] };

  // 1. Separate Components
  const instantComponents = effectData.components.filter(c => c.isInstant);
  const overtimeComponents = effectData.components.filter(c => c.isOverTime);

  // 2. Resolve Instant Components
  for (const component of instantComponents) {
    const res = resolveComponent(newState, targetId, component, effectData.sourceId);
    newState = res.newState;
    results.push(res.message);
  }

  // 3. Register OverTime Components
  if (overtimeComponents.length > 0) {
    const effectId = effectData.id || generateEffectId();
    
    // Create the persistent generic effect entity
    // We treat "Effect" as a first-class entity now
    const persistentEffect: WorldEntity = {
      id: effectId,
      name: effectData.name,
      description: effectData.description || "Active Effect",
      type: "effect",
      createdAt: Date.now(),
      createdBy: "system",
      status: "active",
      persistence: "scene-local", // usually combat effects are scene local
      lastModified: Date.now(),
      data: {
        ...effectData,
        components: overtimeComponents // Store only the OT parts
      } as any // Cast to satisfy specific EffectData requirements if strict
    };

    newState = {
      ...newState,
      entities: {
        ...newState.entities,
        [effectId]: persistentEffect
      }
    };
    
    results.push(`Applied ${effectData.name} (Duration: ${Math.max(...overtimeComponents.map(c => c.duration || 0))} turns)`);
  }

  return { newState, results };
}

/**
 * Resolves a single effect component logic
 */
function resolveComponent(
  state: GameState, 
  targetId: string, 
  component: EffectComponent,
  sourceId: string
): { newState: GameState; message: string } {
  let newState = { ...state };
  let message = "";

  switch (component.effectType) {
    case "damage":
      const dmgRes = applyDamage(newState, targetId, component.amount, component.subtype || "force");
      newState = dmgRes.newState;
      message = `Dealt ${component.amount} ${component.subtype} damage.`;
      break;
      
    case "heal":
      const target = getEntity(newState, targetId);
      if (target) {
        const data = target.data as BaseCharacterData;
        const oldHp = data.hp;
        const newHp = Math.min(data.maxHp, oldHp + component.amount);
        
        if (newHp !== oldHp) {
           newState = updateEntity(newState, targetId, {
             data: { ...data, hp: newHp } as any
           });
           message = `Healed ${component.amount} HP.`;
        } else {
           message = `Heal had no effect (Full HP).`;
        }
      }
      break;
      
    case "condition":
        // TODO: Add condition to character.conditions array
        if (component.subtype) {
            const t = getEntity(newState, targetId);
            if (t) {
                const d = t.data as BaseCharacterData;
                if (!d.conditions.includes(component.subtype as ConditionType)) {
                    newState = updateEntity(newState, targetId, {
                        data: { ...d, conditions: [...d.conditions, component.subtype as ConditionType] } as any
                    });
                    message = `Applied condition: ${component.subtype}`;
                }
            }
        }
        break;
        
    default:
      message = `Unknown effect type: ${component.effectType}`;
  }

  return { newState, message };
}

/**
 * Processes all active effects in a scene (Tick Logic)
 * Called at start of turn or end of round
 */
export function processEffects(
  state: GameState,
  sceneId: string
): { newState: GameState; messages: string[] } {
  let newState = { ...state };
  const messages: string[] = [];
  
  // Find all active effects in this scene
  // Simplified: iterating all entities. Optimization: use a specialized index later.
  const effects = Object.values(newState.entities).filter(e => 
      e.type === "effect" && 
      e.status === "active" && 
      (e.data as any).targetId // Ensure it has a target
  );

  for (const effect of effects) {
      const data = effect.data as EffectData;
      const target = getEntity(newState, data.targetId);
      
      // If target is dead/gone, remove effect
      if (!target || target.status === "destroyed") {
          newState = updateEntity(newState, effect.id, { status: "destroyed" });
          continue;
      }
      
      // Process Components
      let stillActive = false;
      const updatedComponents = data.components.map(c => {
          if (c.duration && c.duration > 0) {
              // Apply Tick
              const res = resolveComponent(newState, data.targetId, c, data.sourceId);
              newState = res.newState;
              messages.push(`[${effect.name}] ${res.message}`);
              
              // Decrement
              return { ...c, duration: c.duration - 1 };
          }
          return c;
      });
      
      // Check if any component still has duration
      if (updatedComponents.some(c => (c.duration || 0) > 0)) {
          console.log(`[DEBUG] Updating effect ${effect.id}. New durations:`, updatedComponents.map(c => c.duration));
          newState = updateEntity(newState, effect.id, {
              data: { ...data, components: updatedComponents } as any
          });
      } else {
          newState = updateEntity(newState, effect.id, { status: "completed" });
          messages.push(`${effect.name} expired.`);
      }
  }

  return { newState, messages };
}
