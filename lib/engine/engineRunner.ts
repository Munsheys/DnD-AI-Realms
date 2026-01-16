import { EngineSystemId } from "./engineRegistry";
import { GameState } from "@/lib/types/game";
import { performRoll, rollDice } from "@/lib/game/diceEngine";
import { resolveCombat, startCombat, nextCombatTurn, checkCombatProbability } from "@/lib/game/combatLogic";
import { generateSceneGraph } from "@/lib/game/graphGenerator";
import { isLocationEntity } from "@/lib/types/entity";

export async function runEngineSystemAdapter(
  id: EngineSystemId,
  input: any,
  gameState: GameState,
  options?: { promptOverride?: string }
): Promise<any> {
  
  switch (id) {
    case "dice-engine":
      // Parse expression from promptOverride (e.g., "1d20+5") or default to d20
      const expression = options?.promptOverride?.trim() || "1d20";
      const parts = expression.match(/(\d+)d(\d+)([+-]\d+)?/);
      
      if (parts) {
        const count = parseInt(parts[1]);
        const sides = parseInt(parts[2]);
        const mod = parts[3] ? parseInt(parts[3]) : 0;
        
        const results = [];
        let total = 0;
        for (let i = 0; i < count; i++) {
            const r = rollDice(sides);
            results.push(r);
            total += r;
        }
        total += mod;

        return {
            diceRoll: {
                expression,
                rolls: results,
                modifier: mod,
                total,
                timestamp: Date.now()
            },
            _debug: { parsed: true, count, sides, mod }
        };
      } else {
        // Fallback simple d20
        return {
            diceRoll: {
                expression: "1d20",
                rolls: [rollDice(20)],
                total: rollDice(20),
                timestamp: Date.now()
            }
        };
      }

    case "world-generation":
        const graph = generateSceneGraph({
            theme: gameState.campaignSeed?.theme || "Fantasy",
            difficulty: "Balanced",
            campaignLength: "Short",
            maxBranchDepth: 3
        });
        return {
            sceneMap: graph,
            _debug: { nodeCount: Object.keys(graph).length }
        };

    case "combat-engine":
        // Check if we are in combat
        const sceneId = gameState.scene?.location || "unknown";
        const combat = gameState.activeCombats?.[sceneId];

        if (combat?.isActive) {
            // Advance turn
            const startRound = combat.round;
            
            // This is a pure function, so we return the DELTA or the NEW STATE
            // But the inspector usually expects "Data" to return. 
            // We'll return the result description.
            const nextState = nextCombatTurn(gameState, sceneId);
            const nextCombat = nextState.activeCombats[sceneId];
            
            return {
                combatResult: {
                    action: "NEXT_TURN",
                    prevRound: startRound,
                    newRound: nextCombat.round,
                    activeEntity: nextCombat.activeCharacterId
                }
            };
        } else {
            // Check probability
            const sceneEntity = gameState.entities?.[sceneId];
            const danger = (sceneEntity && isLocationEntity(sceneEntity)) ? sceneEntity.data.dangerLevel : 0.5;
            const check = checkCombatProbability(danger);
            return {
                combatResult: {
                    action: "PROBABILITY_CHECK",
                    ...check
                }
            };
        }

    default:
      throw new Error(`Engine system ${id} not implemented`);
  }
}
