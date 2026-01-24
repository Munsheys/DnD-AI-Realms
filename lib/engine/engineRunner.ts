import { EngineSystemId, ENGINE_SYSTEM_REGISTRY } from "./engineRegistry";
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

    case "action-resolver":
        const { resolvePlayerAction } = await import("@/lib/game/actionResolver");
        if (!input.engineDirective) throw new Error("Missing engineDirective for resolution");
        const playerId = (gameState as any).players?.[0]?.id || "p1";
        const actionResult = await resolvePlayerAction(gameState, playerId, input.engineDirective.reason || input.playerInput || "Attack");
        return {
            worldConfig: actionResult.state, // Return mutated state as worldConfig for tracking
            _debug: { actionType: input.engineDirective.type }
        };

    case "rest-system":
        const { takeLongRest } = await import("@/lib/game/restSystem");
        const player = (gameState as any).players?.[0] || { id: "p1", level: 1, data: { hp: 0, maxHp: 10 } };
        const restResult = takeLongRest(player, player.level || 1, [], 0); // Mock rest with no supplies requirement
        return {
            worldConfig: restResult.playerData || player,
            _debug: { success: restResult.success, message: restResult.message }
        };

    case "character-simulation":
        const { simulateCharacterGeneration } = await import("@/lib/game/generationSim");
        const char = await simulateCharacterGeneration({
            name: "Test Character",
            type: "npc",
            level: 1,
            theme: "Fantasy"
        });
        return {
            entitiesResolved: [char],
            _debug: { className: char.data.class }
        };

    case "enemy-generation":
        const { createDefaultEnemy } = await import("@/lib/game/enemyGeneration");
        const enemy = createDefaultEnemy("Goblin", 1);
        return {
            entitiesResolved: [enemy],
            _debug: { threat: enemy.data.threatLevel }
        };

    case "item-generation":
        const { simulateItemGeneration } = await import("@/lib/game/generationSim");
        const item = simulateItemGeneration({
            name: "Loot Cache",
            rarity: "common",
            type: "tool",
            theme: "Fantasy"
        });
        return {
            entitiesResolved: [item],
            _debug: { itemType: item.data.itemType }
        };

    case "action-gatekeeper":
        const { evaluateActionNecessity } = await import("@/lib/game/actionGatekeeper");
        const decision = evaluateActionNecessity(input.intent, gameState);
        return {
            gatekeeperDecision: decision,
            _debug: { requiresRoll: decision.requiresRoll }
        };

    case "system-validator":
        const { runSystemValidation } = await import("@/lib/game/systemValidation");
        const validation = await runSystemValidation();
        return {
            heartbeat: {
                tick: Date.now(),
                status: validation.success ? "HEALTHY" : "DEGRADED",
                activeSystems: Object.keys(ENGINE_SYSTEM_REGISTRY).length
            },
            _debug: { results: validation.results, logCount: validation.logs.length }
        };

    case "engine-heartbeat":
        return {
            heartbeat: {
                tick: Date.now(),
                status: "OK",
                activeSystems: Object.keys(ENGINE_SYSTEM_REGISTRY).length
            }
        };

    case "economy-system": {
        const { 
            initiateTrade, 
            validateTransaction, 
            executeTransaction, 
            calculateItemPrice,
            applyPersuasionDiscount 
        } = await import("@/lib/game/tradingSystem");
        
        // Extract trade parameters from input
        const tradeType = input.intent?.metadata?.tradeType || input.metadata?.tradeType || "buy";
        const itemName = input.intent?.metadata?.itemName || input.metadata?.itemName;
        const merchantId = input.merchantId || "npc-merchant-test";
        const playerId = input.playerId || "player-test";
        const persuasionRoll = input.persuasionRoll;
        
        // Mock entities if not in gameState
        if (!gameState.entities[merchantId]) {
            gameState.entities[merchantId] = {
                id: merchantId,
                name: "Test Merchant",
                type: "npc",
                description: "A test merchant",
                createdAt: Date.now(),
                createdBy: "system",
                status: "active",
                persistence: "persistent",
                lastModified: Date.now(),
                data: {
                    relationship: "neutral",
                    isAlive: true,
                    locationId: "scene-test",
                    occupation: "merchant",
                    gold: 1000,
                    stockInventoryId: "inv-merchant-stock",
                    inventoryId: "inv-merchant-personal",
                    race: "human",
                    class: "fighter",
                    level: 1,
                    backstory: "Test",
                    background: { type: "guild artisan", name: "Merchant", narrative: "Test" },
                    affinity: {},
                    stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 14 },
                    baseStats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 14 },
                    hp: 8,
                    maxHp: 8,
                    hitDieType: 8,
                    xp: 0,
                    skills: [],
                    spellSlots: {},
                    restState: { 
                        shortRestsAvailable: 2,
                        lastLongRest: Date.now(),
                        weaponActionCooldowns: {},
                        spellSlots: {},
                        hitDiceRemaining: 1
                    },
                    resourcesId: "res-merchant",
                    equippedSlots: {},
                    equippedIds: [],
                    knownSpellIds: []
                }
            };
            
            // Add stock inventory
            gameState.entities["inv-merchant-stock"] = {
                id: "inv-merchant-stock",
                name: "Merchant Stock",
                type: "inventory",
                description: "Merchant's wares",
                createdAt: Date.now(),
                createdBy: "system",
                status: "active",
                persistence: "persistent",
                lastModified: Date.now(),
                data: {
                    ownerId: merchantId,
                    items: ["item-healing-potion"],
                    capacity: 200,
                    currentWeight: 1
                }
            };
            
            // Add healing potion
            gameState.entities["item-healing-potion"] = {
                id: "item-healing-potion",
                name: "Healing Potion",
                type: "item",
                description: "Restores 2d4+2 HP",
                createdAt: Date.now(),
                createdBy: "system",
                status: "active",
                persistence: "persistent",
                lastModified: Date.now(),
                data: {
                    itemType: "consumable",
                    rarity: "common",
                    weight: 0.5,
                    cost: 50,
                    equipped: false,
                    charges: 1,
                    maxCharges: 1
                }
            };
        }
        
        // Initiate trade
        const tradeInit = initiateTrade(gameState, playerId, merchantId);
        
        if (!tradeInit.valid) {
            return {
                worldConfig: gameState,
                _debug: { 
                    error: tradeInit.error,
                    tradeType,
                    itemName
                }
            };
        }
        
        // Find item by name if provided
        let targetItemId = "item-healing-potion"; // default
        if (itemName && tradeInit.inventory) {
            const foundItem = tradeInit.inventory.items.find((item: any) => 
                item.name.toLowerCase().includes(itemName.toLowerCase())
            );
            if (foundItem) {
                targetItemId = foundItem.id;
            }
        }
        
        // Calculate price
        const item = gameState.entities[targetItemId];
        let basePrice = calculateItemPrice(item, tradeType);
        let finalPrice = basePrice;
        let discountInfo = null;
        
        // Apply persuasion discount if provided
        if (persuasionRoll && tradeType === "buy") {
            const discountResult = applyPersuasionDiscount(basePrice, persuasionRoll);
            finalPrice = discountResult.finalPrice;
            discountInfo = discountResult;
        }
        
        // Validate transaction
        const validation = validateTransaction(
            gameState,
            playerId,
            merchantId,
            targetItemId,
            1,
            tradeType,
            finalPrice
        );
        
        if (!validation.valid) {
            return {
                worldConfig: gameState,
                _debug: {
                    error: validation.error,
                    tradeType,
                    itemName: item?.name,
                    price: finalPrice,
                    validation: "FAILED"
                }
            };
        }
        
        // Execute transaction
        const transaction = executeTransaction(
            gameState,
            playerId,
            merchantId,
            targetItemId,
            1,
            tradeType,
            finalPrice
        );
        
        return {
            worldConfig: transaction.newState || gameState,
            _debug: {
                success: transaction.success,
                message: transaction.message,
                tradeType,
                itemName: item?.name,
                basePrice,
                finalPrice,
                discount: discountInfo,
                validation: "PASSED"
            }
        };
    }

    case "inventory-system": {
        const { getEntity } = await import("@/lib/game/entityHelpers");
        
        const action = input.action || "list";
        const targetPlayerId = input.playerId || "player-test";
        const itemId = input.itemId;
        
        // Mock player if not exists
        if (!gameState.entities[targetPlayerId]) {
            gameState.entities[targetPlayerId] = {
                id: targetPlayerId,
                name: "Test Player",
                type: "player",
                description: "A test player",
                createdAt: Date.now(),
                createdBy: "system",
                status: "active",
                persistence: "persistent",
                lastModified: Date.now(),
                data: {
                    userId: "user-test",
                    gold: 100,
                    inventoryId: "inv-player-test",
                    race: "human",
                    class: "fighter",
                    level: 1,
                    backstory: "Test",
                    background: { type: "soldier", name: "Soldier", narrative: "Test" },
                    affinity: {},
                    stats: { str: 16, dex: 14, con: 15, int: 10, wis: 12, cha: 8 },
                    baseStats: { str: 16, dex: 14, con: 15, int: 10, wis: 12, cha: 8 },
                    hp: 12,
                    maxHp: 12,
                    hitDieType: 10,
                    xp: 0,
                    skills: [],
                    spellSlots: {},
                    restState: { 
                        shortRestsAvailable: 2,
                        lastLongRest: Date.now(),
                        weaponActionCooldowns: {},
                        spellSlots: {},
                        hitDiceRemaining: 1
                    },
                    resourcesId: "res-player",
                    equippedSlots: {},
                    equippedIds: [],
                    knownSpellIds: []
                }
            };
            
            gameState.entities["inv-player-test"] = {
                id: "inv-player-test",
                name: "Player Inventory",
                type: "inventory",
                description: "Player's backpack",
                createdAt: Date.now(),
                createdBy: "system",
                status: "active",
                persistence: "persistent",
                lastModified: Date.now(),
                data: {
                    ownerId: targetPlayerId,
                    items: [],
                    capacity: 100,
                    currentWeight: 0
                }
            };
        }
        
        const playerData = gameState.entities[targetPlayerId].data as any;
        const inventory = getEntity(gameState, playerData.inventoryId);
        
        if (!inventory || inventory.type !== "inventory") {
            return {
                worldConfig: gameState,
                _debug: { error: "Inventory not found" }
            };
        }
        
        const items = (inventory.data as any).items.map((id: string) => {
            const item = gameState.entities[id];
            return item ? { id: item.id, name: item.name, type: item.type } : null;
        }).filter(Boolean);
        
        return {
            worldConfig: gameState,
            _debug: {
                action,
                itemCount: items.length,
                items,
                capacity: (inventory.data as any).capacity
            }
        };
    }

    default:
      throw new Error(`Engine system ${id} not implemented`);
  }
}
