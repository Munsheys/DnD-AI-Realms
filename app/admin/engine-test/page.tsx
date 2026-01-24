"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { GameState } from "@/lib/types/game";
import { WorldEntity, PlayerData, EnemyData, isPlayerEntity, isEnemyEntity, isNPCEntity, isResourcesEntity, Race, Class, BackgroundType, ResourcesData } from "@/lib/types/entity";
import { simulatePlayerGeneration, simulateCharacterGeneration } from "@/lib/game/generationSim";
import { resolvePlayerAction } from "@/lib/game/actionResolver";
import { startCombat, nextCombatTurn } from "@/lib/game/combatLogic";
import { takeLongRest } from "@/lib/game/restSystem";
import { updateEntity, addEntity } from "@/lib/game/entityHelpers";
import { getCommonReferenceDB } from "@/lib/game/commonReferenceDB";
import { 
    createResourcesEntity, 
    consumeAction, 
    consumeBonusAction, 
    consumeSpellSlot, 
    rechargeOnTurn,
    rechargeOnLongRest
} from "@/lib/game/resourceHelpers";

// Mock ACTION entities (will be replaced with real DB fetch)
const MOCK_ACTIONS = [
    {
        id: "action_basic_attack",
        name: "Basic Attack",
        level: 0,
        targeting: { scope: "single" as const, targetType: "enemy" as const },
        duration: { type: "instantaneous" as const },
        damageInstances: [{ formula: "1d8+3", type: "slashing", context: "weapon" }],
        resourceCosts: [{ type: "action" as const, amount: 1 }]
    },
    {
        id: "action_pommel_strike",
        name: "Pommel Strike",
        level: 0,
        targeting: { scope: "single" as const, targetType: "enemy" as const },
        duration: { type: "instantaneous" as const },
        damageInstances: [{ formula: "1d4+3", type: "bludgeoning", context: "bonus" }],
        resourceCosts: [{ type: "bonus_action" as const, amount: 1 }]
    },
    {
        id: "spell_fireball",
        name: "Fireball",
        level: 3,
        targeting: { scope: "multiple" as const, targetType: "any" as const, count: 6 },
        duration: { type: "instantaneous" as const },
        damageInstances: [{ formula: "8d6", type: "fire", context: "spell" }],
        resourceCosts: [{ type: "action" as const, amount: 1 }, { type: "spell_slot" as const, amount: 1, level: 3 }]
    },
    {
        id: "spell_magic_missile",
        name: "Magic Missile",
        level: 1,
        targeting: { scope: "multiple" as const, targetType: "any" as const, count: 3 },
        duration: { type: "instantaneous" as const },
        damageInstances: [{ formula: "1d4+1", type: "force", context: "spell" }],
        resourceCosts: [{ type: "action" as const, amount: 1 }, { type: "spell_slot" as const, amount: 1, level: 1 }]
    },
    {
        id: "spell_healing_word",
        name: "Healing Word",
        level: 1,
        targeting: { scope: "single" as const, targetType: "ally" as const },
        duration: { type: "instantaneous" as const },
        damageInstances: [{ formula: "1d4+3", type: "healing", context: "spell" }],
        resourceCosts: [{ type: "bonus_action" as const, amount: 1 }, { type: "spell_slot" as const, amount: 1, level: 1 }]
    },
    {
        id: "spell_shield",
        name: "Shield",
        level: 1,
        targeting: { scope: "self" as const, targetType: "ally" as const },
        duration: { type: "turns" as const, turns: 1 },
        damageInstances: [],
        resourceCosts: [{ type: "reaction" as const, amount: 1 }, { type: "spell_slot" as const, amount: 1, level: 1 }]
    }
];

const getAC = (entity: WorldEntity): number => {
    if (isEnemyEntity(entity)) return entity.data.ac;
    if (isPlayerEntity(entity)) {
        const dex = entity.data.stats.dex;
        const dexMod = Math.floor((dex - 10) / 2);
        return 10 + dexMod;
    }
    return 10;
};

type TestLog = { id: string; message: string; type: 'info' | 'combat' | 'error' | 'success' };

export default function EngineTestPage() {
    const [state, setState] = useState<GameState | null>(null);
    const [logs, setLogs] = useState<TestLog[]>([]);
    const [selectedTarget, setSelectedTarget] = useState<string | null>(null);
    const [queuedAction, setQueuedAction] = useState<string | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const logCounterRef = React.useRef(0);

    // --- State Initialization ---
    useEffect(() => {
        const initialState: GameState = {
            campaignId: "test-campaign",
            sessionId: "test-session",
            phase: "RESOLUTION",
            phaseType: "SIMULTANEOUS",
            turnOrder: [],
            activeCharacterId: undefined,
            scene: { location: "loc-test", description: "The Proving Grounds" },
            narrativeAnchors: [],
            entities: {
                "loc-test": {
                    id: "loc-test",
                    type: "location",
                    name: "The Proving Grounds",
                    description: "A magical arena designed for testing engine protocols.",
                    createdAt: Date.now(),
                    lastModified: Date.now(),
                    createdBy: "system",
                    status: "active",
                    persistence: "persistent",
                    data: {
                        parentLocationId: undefined,
                        isDiscovered: true,
                        features: [],
                        connectedLocationIds: [],
                        dangerLevel: 0,
                        difficultyRating: 1,
                        sceneType: "MAIN_PATH",
                        pathDepth: 0,
                        branchId: undefined,
                        branchTier: 0,
                        branchDepth: 0,
                        continuationAttempts: 0,
                        branchForkAttempts: 0,
                        x: 0,
                        y: 0,
                        turnCounter: 0,
                        maxDifficultyReached: 1,
                        startingDangerLevel: 0,
                        areaId: "test-area",
                        goal: { description: "Testing Ground", status: "PENDING", requiredByEngine: false }
                    }
                }
            },
            playerPositions: {},
            memories: [],
            activeCombats: {
                "loc-test": {
                    isActive: true,
                    round: 1,
                    enemyIds: [],
                    turnOrder: [],
                    activeCharacterId: undefined,
                    turnCount: 1
                }
            },
            campaignSeed: { theme: "Technical Exploration", worldTension: 5, worldEvents: [], questFlags: {}, majorNPCs: [], pvpEnabled: false },
            turnCount: 1,
            timeOfDay: "Morning",
            pendingRolls: [],
            worldFlags: {},
            pendingActions: {},
            sceneLocks: {}
        };
        setState(initialState);
        addLog("Engine Protolabs Online. Combat mode locked [ALWAYS_ACTIVE].", "info");
    }, []);

    const addLog = useCallback((message: string, type: 'info' | 'combat' | 'error' | 'success' = 'info') => {
        const id = `log-${++logCounterRef.current}`;
        setLogs(prev => [{ id, message, type }, ...prev.slice(0, 49)]);
    }, []);

    // --- Selectors ---
    const activeCharacterId = state?.activeCombats["loc-test"]?.activeCharacterId;
    const activeCharacter = useMemo(() => {
        if (!state || !activeCharacterId) return null;
        return state.entities[activeCharacterId];
    }, [state, activeCharacterId]);

    const npcEntities = useMemo(() => {
        if (!state) return [];
        return Object.values(state.entities).filter(isNPCEntity);
    }, [state]);

    const enemyEntities = useMemo(() => {
        if (!state) return [];
        return Object.values(state.entities).filter(isEnemyEntity);
    }, [state]);

    const getResources = useCallback((characterId: string) => {
        const character = state?.entities[characterId];
        if (!character || (!isNPCEntity(character) && !isEnemyEntity(character))) return null;
        const resId = character.data.resourcesId;
        if (!resId) return null;
        const resEntity = state?.entities[resId];
        return (resEntity && isResourcesEntity(resEntity)) ? resEntity.data : null;
    }, [state]);


    // --- Engine Sync ---
    const syncCombatState = useCallback((s: GameState) => {
        const nIds = Object.values(s.entities).filter(isNPCEntity).map(e => e.id);
        const eIds = Object.values(s.entities).filter(isEnemyEntity).map(e => e.id);
        
        if (nIds.length + eIds.length === 0) return s;
        
        return startCombat(s, "loc-test", nIds, eIds);
    }, []);

    // --- Actions ---
    const spawnHero = () => {
        if (!state) return;
        
        // Get reference DB for dynamic selection
        const refDB = getCommonReferenceDB();
        
        // Pull races from ref-db (dynamic - grows as you add more races)
        const availableRaces = refDB.races.length > 0 
            ? refDB.races.map(r => r.id as Race)
            : ["human", "elf", "dwarf", "halfling"] as Race[]; // Fallback if ref-db is empty
        
        // Pull classes from ref-db (fallback to hardcoded until ref-db is populated)
        const availableClasses = refDB.classes.length > 0
            ? refDB.classes.map(c => c.id as Class)
            : ["fighter", "wizard", "rogue", "cleric", "ranger", "paladin", "barbarian", "bard", "druid", "monk", "sorcerer", "warlock"] as Class[];
        
        // Pull backgrounds from ref-db (fallback to hardcoded until ref-db is populated)
        const availableBackgrounds = refDB.backgrounds.length > 0
            ? refDB.backgrounds.map(b => b.id as BackgroundType)
            : ["soldier", "criminal", "noble", "sage", "acolyte", "urchin", "outlander"] as BackgroundType[];
        
        // Random selection from available options
        const randomRace = availableRaces[Math.floor(Math.random() * availableRaces.length)];
        const randomClass = availableClasses[Math.floor(Math.random() * availableClasses.length)];
        const randomBackground = availableBackgrounds[Math.floor(Math.random() * availableBackgrounds.length)];
        const randomLevel = Math.floor(Math.random() * 5) + 3; // Level 3-7
        
        const hero = simulateCharacterGeneration({ 
            name: `${randomRace.charAt(0).toUpperCase() + randomRace.slice(1)} ${randomClass.charAt(0).toUpperCase() + randomClass.slice(1)}`,
            type: "npc", 
            level: randomLevel,
            race: randomRace,
            class: randomClass,
            theme: `A ${randomBackground} ${randomRace} ${randomClass}`
        });
        
        // Create Resources entity for this character
        const resourcesEntity = createResourcesEntity(hero.id, randomClass, randomLevel);
        const heroWithResources = {
            ...hero,
            data: {
                ...hero.data,
                resourcesId: resourcesEntity.id
            }
        } as WorldEntity;
        
        let newState = addEntity(state, heroWithResources);
        newState = addEntity(newState, resourcesEntity);
        newState = syncCombatState(newState);
        
        setState(newState);
        addLog(`Spawned Hero: ${hero.name} (Level ${randomLevel} ${randomRace} ${randomClass}). Added to initiative queue.`, "success");
        addLog(`📊 Ref-DB Stats: ${availableRaces.length} races, ${availableClasses.length} classes, ${availableBackgrounds.length} backgrounds`, "info");
    };

    const spawnVillain = () => {
        if (!state) return;
        
        const refDB = getCommonReferenceDB();
        const availableRaces = refDB.races.length > 0 
            ? refDB.races.map(r => r.id as Race)
            : ["orc", "goblin", "drow"] as Race[];
            
        const randomRace = availableRaces[Math.floor(Math.random() * availableRaces.length)];
        const randomLevel = Math.floor(Math.random() * 5) + 4; // Level 4-8
        
        const villain = simulateCharacterGeneration({ 
            name: `${randomRace.charAt(0).toUpperCase() + randomRace.slice(1)} Marauder`, 
            type: "enemy", 
            level: randomLevel,
            race: randomRace,
            class: "fighter", // Defaulting to fighter for generic enemies
            theme: `A fierce ${randomRace} warrior`
        });
        
        // Create Resources entity
        const resourcesEntity = createResourcesEntity(villain.id, "fighter", randomLevel);
        const villainWithResources = {
            ...villain,
            data: {
                ...villain.data,
                resourcesId: resourcesEntity.id
            }
        } as WorldEntity;

        let newState = addEntity(state, villainWithResources);
        newState = addEntity(newState, resourcesEntity);
        newState = syncCombatState(newState);
        
        setState(newState);
        addLog(`Spawned Villain: ${villain.name} (Level ${randomLevel} ${randomRace}). Added to hostile queue.`, "success");
    };

    const handleNextTurn = () => {
        if (!state) return;
        let newState = nextCombatTurn(state, "loc-test");
        const nextId = newState.activeCombats["loc-test"].activeCharacterId || "";
        
        // Recharge resources for the next character
        const nextChar = newState.entities[nextId];
        if (nextChar && (isNPCEntity(nextChar) || isEnemyEntity(nextChar))) {
            const resId = nextChar.data.resourcesId;
            if (resId) {
                newState = rechargeOnTurn(newState, resId);
            }
        }

        setState(newState);
        addLog(`Advanced to next turn: ${nextChar?.name || "Unknown"}`, "info");
    };

    const queueAction = (actionId: string) => {
        if (!state || !activeCharacterId) return;
        
        const action = MOCK_ACTIONS.find(a => a.id === actionId);
        if (!action) {
            addLog("Action not found", "error");
            return;
        }

        const economy = getResources(activeCharacterId);
        if (!economy) {
            addLog("Resources not found for character", "error");
            return;
        }
        
        // Check resource costs
        for (const cost of action.resourceCosts) {
            if (cost.type === "action" && economy.combatResources.action.current <= 0) {
                addLog("No action remaining this turn.", "error");
                return;
            }
            if (cost.type === "bonus_action" && economy.combatResources.bonusAction.current <= 0) {
                addLog("No bonus action remaining this turn.", "error");
                return;
            }
            if (cost.type === "spell_slot") {
                const lvl = cost.level || action.level || 1;
                if (!economy.spellSlots[lvl] || economy.spellSlots[lvl].current <= 0) {
                    addLog(`Insufficient Level ${lvl} spell slots.`, "error");
                    return;
                }
            }
        }

        setQueuedAction(actionId);
        addLog(`Queued: ${action.name}`, "info");
    };

    const executeQueuedAction = async () => {
        if (!state || !activeCharacterId || isProcessing || !queuedAction || !selectedTarget) return;
        
        const action = MOCK_ACTIONS.find(a => a.id === queuedAction);
        if (!action) {
            addLog("Action not found", "error");
            return;
        }

        setIsProcessing(true);
        try {
            const target = state.entities[selectedTarget];
            if (!target) {
                addLog("Target not found", "error");
                setIsProcessing(false);
                return;
            }

            const { state: newState, result } = resolvePlayerAction(state, activeCharacterId, action.name, target.id);
            let finalState = newState;
            
            // Consume resources using helpers
            const resources = getResources(activeCharacterId);
            if (resources) {
                const char = state.entities[activeCharacterId];
                const resId = (char && (isNPCEntity(char) || isEnemyEntity(char))) ? char.data.resourcesId : "";
                
                if (resId) {
                    for (const cost of action.resourceCosts) {
                        if (cost.type === "action") {
                            const res = consumeAction(finalState, resId);
                            finalState = res.state;
                        } else if (cost.type === "bonus_action") {
                            const res = consumeBonusAction(finalState, resId);
                            finalState = res.state;
                        } else if (cost.type === "spell_slot") {
                            const lvl = cost.level || action.level || 1;
                            const res = consumeSpellSlot(finalState, resId, lvl);
                            finalState = res.state;
                            if (res.success) addLog(res.message, "info");
                        }
                    }
                }
            }

            // Damage logic
            if (result.success && result.hit && result.damage) {
                const targetEntity = finalState.entities[target.id] as any;
                const newHp = Math.max(0, (targetEntity.data.hp || 0) - result.damage);
                finalState = updateEntity(finalState, target.id, { data: { ...targetEntity.data, hp: newHp } } as any);
                if (newHp === 0) addLog(`${targetEntity.name} has been defeated!`, "success");
            }

            setState(finalState);
            addLog(`${activeCharacter?.name}: ${action.name} - ${result.message}`, result.success ? "combat" : "error");
            
            // Clear queued action and target
            setQueuedAction(null);
            setSelectedTarget(null);
        } catch (err: any) {
            addLog(`Action failed: ${err.message}`, "error");
        } finally {
            setIsProcessing(false);
        }
    };

    const handleLongRest = () => {
        if (!state || !activeCharacterId) return;
        const character = state.entities[activeCharacterId];
        if (!isPlayerEntity(character) && !isNPCEntity(character)) return;
        
        // 1. Restore core character data (HP, etc)
        const result = takeLongRest(character.data as PlayerData, character.data.level, [], 0);
        if (result.success && result.playerData) {
            let newState = updateEntity(state, character.id, { data: result.playerData });
            
            // 2. Restore Resources entity
            const resId = character.data.resourcesId;
            if (resId) {
                newState = rechargeOnLongRest(newState, resId);
            }
            
            setState(newState);
            addLog(`${character.name} took a long rest. Vitality and Resources restored.`, "success");
        }
    };

    const updateGold = (amount: number) => {
        if (!state || !activeCharacterId) return;
        const character = state.entities[activeCharacterId];
        if (!isPlayerEntity(character) && !isNPCEntity(character) && !isEnemyEntity(character)) return;
        const newData = { ...character.data, gold: Math.max(0, (character.data.gold || 0) + amount) };
        const newState = updateEntity(state, character.id, { data: newData } as any);
        setState(newState);
        addLog(`${character.name} gold ${amount > 0 ? 'increased' : 'decreased'} by ${Math.abs(amount)}.`, "info");
    };

    // --- Components ---
    const ResourceBar = ({ label, current, max, color }: { label: string, current: number, max: number, color: string }) => (
        <div className="mb-3">
            <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider mb-1 text-slate-400">
                <span>{label}</span>
                <span>{current} / {max}</span>
            </div>
            <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden border border-slate-700/50">
                <div className={`h-full transition-all duration-500 ${color}`} style={{ width: `${(current / Math.max(1, max)) * 100}%` }} />
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-[#050505] text-slate-300 p-8 font-sans selection:bg-indigo-500/30">
            <header className="flex justify-between items-center mb-10 border-b border-white/5 pb-8">
                <div>
                    <h1 className="text-4xl font-black text-white tracking-tighter uppercase italic">
                        Engine <span className="text-indigo-500">Protolabs</span>
                    </h1>
                    <p className="text-slate-500 font-medium text-sm mt-1 uppercase tracking-[0.2em]">
                        v4.18.0 // Live Mechanical Stress Test
                    </p>
                </div>
                <div className="flex gap-3">
                    <button onClick={handleLongRest} className="px-6 py-2.5 bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 rounded-lg font-bold text-xs uppercase tracking-widest transition-all">Long Rest</button>
                    <button onClick={() => window.location.reload()} className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-400 rounded-lg border border-slate-700 transition-all">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                    </button>
                </div>
            </header>

            <main className="grid grid-cols-12 gap-8">
                <div className="col-span-12 lg:col-span-8 space-y-8">
                    <div className="p-6 bg-slate-900/40 border border-white/5 rounded-2xl flex items-center justify-between backdrop-blur-xl">
                        <div className="flex gap-4">
                            <button onClick={spawnHero} className="flex flex-col items-center gap-2 group">
                                <div className="w-12 h-12 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 group-hover:scale-110 group-hover:bg-indigo-600/30 transition-all">
                                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                                </div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Spawn Hero</span>
                            </button>
                            <button onClick={spawnVillain} className="flex flex-col items-center gap-2 group">
                                <div className="w-12 h-12 rounded-xl bg-red-600/20 border border-red-500/30 flex items-center justify-center text-red-400 group-hover:scale-110 group-hover:bg-red-600/30 transition-all">
                                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                                </div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Spawn Villain</span>
                            </button>
                        </div>
                        <div className="h-10 w-px bg-white/5 mx-4" />
                        <div className="flex gap-4">
                            <div className="px-6 py-3 bg-indigo-600/10 border border-indigo-500/30 rounded-xl flex items-center gap-3">
                                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                                <span className="text-xs font-black uppercase italic text-indigo-400">Round {state?.activeCombats["loc-test"]?.round || 1}</span>
                            </div>
                            <button onClick={handleNextTurn} className="px-8 py-3 bg-indigo-600 text-white font-black text-sm rounded-xl hover:bg-indigo-500 shadow-xl shadow-indigo-600/20 transition-all uppercase tracking-tighter italic">End Turn</button>
                        </div>
                    </div>

                    {/* --- Tactical Protocol Legend --- */}
                    <div className="p-4 bg-slate-900/20 border border-white/5 rounded-xl flex flex-wrap gap-6 items-center justify-center">
                        <div className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mr-2">Resource Legend:</div>
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-amber-500" />
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">[A] Action</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-sky-500" />
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">[BA] Bonus Action</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-emerald-500" />
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">[R] Reaction</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-indigo-500" />
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">[LX] Spell Slot</span>
                        </div>
                    </div>


                    <div className="grid grid-cols-2 gap-6">
                        <section className="space-y-4">
                            <h2 className="text-xs font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-indigo-500" />
                                Allied Forces
                            </h2>
                            {npcEntities.length === 0 ? (
                                <div className="h-40 border-2 border-dashed border-white/5 rounded-3xl flex items-center justify-center text-slate-700 text-xs font-bold uppercase tracking-widest italic">Bivouac empty</div>
                            ) : npcEntities.map(npc => (
                                <div 
                                    key={npc.id} 
                                    onClick={() => setSelectedTarget(npc.id)}
                                    className={`p-6 rounded-3xl border transition-all cursor-pointer ${
                                        selectedTarget === npc.id ? 'ring-2 ring-green-500 bg-green-950/20 border-green-500/50' :
                                        activeCharacterId === npc.id ? 'bg-indigo-950/20 border-indigo-500/50 scale-[1.02]' : 
                                        'bg-slate-900/30 border-white/5 hover:border-white/10'
                                    }`}
                                >
                                    <div className="flex justify-between items-start mb-6">
                                        <div>
                                            <h3 className="text-xl font-black text-white tracking-tighter italic uppercase underline decoration-indigo-500 decoration-2 underline-offset-4">{npc.name}</h3>
                                            <div className="text-[10px] font-black text-indigo-500/70 uppercase tracking-widest mt-1">{npc.data.class} • Level {npc.data.level}</div>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-2xl font-black text-white tracking-tighter italic">AC {getAC(npc)}</div>
                                            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Defense Grade</div>
                                        </div>
                                    </div>
                                    <ResourceBar label="Vitality" current={npc.data.hp} max={npc.data.maxHp} color="bg-indigo-500" />
                                    <ResourceBar label="Reserves" current={npc.data.gold} max={500} color="bg-yellow-500" />
                                    
                                    {/* --- Capabilities (Resources Entity) --- */}
                                    {(() => {
                                        const res = getResources(npc.id);
                                        if (!res) return null;
                                        return (
                                            <div className="mt-6 space-y-4">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Economy</span>
                                                    <div className="flex gap-3">
                                                        <div className="flex gap-1" title="Actions (A)">
                                                            {Array.from({ length: res.combatResources.action.max }).map((_, i) => (
                                                                <div key={i} className={`w-2.5 h-2.5 rounded-full border border-white/10 ${i < res.combatResources.action.current ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]' : 'bg-slate-800'}`} />
                                                            ))}
                                                        </div>
                                                        <div className="flex gap-1" title="Bonus Actions (BA)">
                                                            {Array.from({ length: res.combatResources.bonusAction.max }).map((_, i) => (
                                                                <div key={i} className={`w-2.5 h-2.5 rounded-full border border-white/10 ${i < res.combatResources.bonusAction.current ? 'bg-sky-500 shadow-[0_0_8px_rgba(14,165,233,0.5)]' : 'bg-slate-800'}`} />
                                                            ))}
                                                        </div>
                                                        <div className="flex gap-1" title="Reactions (R)">
                                                            {Array.from({ length: res.combatResources.reaction.max }).map((_, i) => (
                                                                <div key={i} className={`w-2.5 h-2.5 rounded-full border border-white/10 ${i < res.combatResources.reaction.current ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-slate-800'}`} />
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Class Feature Resources */}
                                                {Object.keys(res.classFeatureResources).length > 0 && (
                                                    <div className="space-y-2">
                                                        {Object.entries(res.classFeatureResources).map(([key, info]) => (
                                                            <div key={key} className="flex flex-col gap-1">
                                                                <div className="flex justify-between text-[9px] font-black uppercase tracking-widest text-slate-400">
                                                                    <span>{key.replace('_', ' ')}</span>
                                                                    <span>{info.current} / {info.max}</span>
                                                                </div>
                                                                <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                                                                    <div className="h-full bg-indigo-400 transition-all" style={{ width: `${(info.current / info.max) * 100}%` }} />
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}

                                                {Object.keys(res.spellSlots).length > 0 && (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {Object.entries(res.spellSlots).map(([lvl, info]) => (
                                                            <div key={lvl} className="px-2 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded flex items-center gap-2">
                                                                <span className="text-[9px] font-bold text-indigo-400">L{lvl}</span>
                                                                <div className="flex gap-0.5">
                                                                    {Array.from({ length: info.max }).map((_, i) => (
                                                                        <div key={i} className={`w-1.5 h-1.5 rounded-full ${i < info.current ? 'bg-indigo-500' : 'bg-slate-700'}`} />
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })()}
                                    {npc.data.equippedSlots && Object.values(npc.data.equippedSlots).some(id => id) && (
                                        <div className="mt-6 pt-6 border-t border-white/5">
                                            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-3 block">Equipped</span>
                                            <div className="flex flex-wrap gap-2 text-[9px] text-slate-400">
                                                {Object.entries(npc.data.equippedSlots).filter(([_, id]) => id).map(([slot, id]) => (
                                                    <div key={slot} className="px-2 py-1 bg-slate-800 rounded border border-white/5">
                                                        {slot}: {id}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </section>

                        <section className="space-y-4">
                            <h2 className="text-xs font-black text-red-400 uppercase tracking-widest flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-red-500" />
                                Hostile Resistance
                            </h2>
                            {enemyEntities.length === 0 ? (
                                <div className="h-40 border-2 border-dashed border-white/5 rounded-3xl flex items-center justify-center text-slate-700 text-xs font-bold uppercase tracking-widest italic">No hostiles detected</div>
                            ) : enemyEntities.map(enemy => (
                                <div 
                                    key={enemy.id}
                                    onClick={() => setSelectedTarget(enemy.id)}
                                    className={`p-6 rounded-3xl border transition-all cursor-pointer ${
                                        selectedTarget === enemy.id ? 'ring-2 ring-red-500 bg-red-950/20 border-red-500/50' :
                                        activeCharacterId === enemy.id ? 'bg-red-950/20 border-red-500/50 scale-[1.02]' : 
                                        'bg-slate-900/30 border-white/5 hover:border-white/10'
                                    }`}
                                >
                                    <h3 className="text-xl font-black text-white tracking-tighter italic uppercase underline decoration-red-500 decoration-2 underline-offset-4 mb-1">{enemy.name}</h3>
                                    <div className="text-[10px] font-black text-red-500/70 uppercase tracking-widest mb-4">Threat Level: {enemy.data.threatLevel || 'Standard'}</div>
                                    <ResourceBar label="Integrity" current={enemy.data.hp} max={enemy.data.maxHp} color="bg-red-500" />
                                    
                                    {/* --- Capabilities (Resources Entity) --- */}
                                    {(() => {
                                        const res = getResources(enemy.id);
                                        if (!res) return null;
                                        return (
                                            <div className="mt-6 space-y-4">
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Threat Resources</span>
                                                    <div className="flex gap-2">
                                                        <div className="flex gap-1" title="Actions (A)">
                                                            {Array.from({ length: res.combatResources.action.max }).map((_, i) => (
                                                                <div key={i} className={`w-2.5 h-2.5 rounded-sm border border-white/10 ${i < res.combatResources.action.current ? 'bg-red-500' : 'bg-slate-800'}`} />
                                                            ))}
                                                        </div>
                                                        <div className="flex gap-1" title="Bonus Actions (BA)">
                                                            {Array.from({ length: res.combatResources.bonusAction.max }).map((_, i) => (
                                                                <div key={i} className={`w-2 h-2 rounded-full border border-white/10 ${i < res.combatResources.bonusAction.current ? 'bg-orange-500' : 'bg-slate-800'}`} />
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                                
                                                {/* Enemy Specific Resources */}
                                                {Object.keys(res.classFeatureResources).length > 0 && (
                                                    <div className="space-y-1">
                                                        {Object.entries(res.classFeatureResources).map(([key, info]) => (
                                                            <div key={key} className="flex justify-between items-center px-2 py-1 bg-red-950/20 border border-red-900/30 rounded text-[8px] font-black uppercase text-red-400">
                                                                <span>{key.replace('_', ' ')}</span>
                                                                <span>{info.current}/{info.max}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })()}
                                    <div className="mt-6 pt-6 border-t border-white/5">
                                        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-2 block">Inventory Trace</span>
                                        <div className="flex flex-wrap gap-1">
                                            {enemy.data.equippedIds?.map(id => (
                                                <div key={id} className="px-2 py-1 bg-white/5 border border-white/10 rounded text-[8px] font-bold text-slate-400 uppercase">REF:{id.slice(-4)}</div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </section>
                    </div>
                </div>

                <div className="col-span-12 lg:col-span-4 space-y-8 flex flex-col h-[calc(100vh-160px)]">
                    <div className="p-6 bg-slate-900/40 border border-white/5 rounded-[2rem] flex flex-col gap-4 backdrop-blur-xl shrink-0">
                        <div className="flex justify-between items-center border-b border-white/5 pb-4">
                            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">Tactical Protocols</h2>
                            {selectedTarget && (
                                <div className="text-[9px] text-green-400 font-bold uppercase tracking-wider flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                                    Target Locked
                                </div>
                            )}
                        </div>
                        {activeCharacterId ? (
                            <>
                                    <div className="flex justify-between items-center mb-4">
                                        <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-500">Tactical Protocols</h2>
                                        <div className="text-[9px] font-bold text-slate-500 italic">Target Required</div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        {MOCK_ACTIONS.map(action => {
                                            const costs = action.resourceCosts.map(c => {
                                                if (c.type === 'action') return 'A';
                                                if (c.type === 'bonus_action') return 'BA';
                                                if (c.type === 'reaction') return 'R';
                                                if (c.type === 'spell_slot') return `L${c.level || action.level}`;
                                                return '';
                                            }).filter(Boolean).join('+');
                                            
                                            return (
                                                <button 
                                                    key={action.id}
                                                    onClick={() => queueAction(action.id)}
                                                    className={`p-4 rounded-xl border text-left transition-all ${
                                                        queuedAction === action.id 
                                                            ? 'bg-indigo-600 border-indigo-400 ring-2 ring-indigo-500/50' 
                                                            : 'bg-slate-800/50 border-white/5 hover:border-white/10'
                                                    }`}
                                                >
                                                    <div className="text-xs font-black text-white uppercase mb-1">{action.name}</div>
                                                    <div className="text-[9px] font-black text-indigo-400/80 uppercase tracking-widest">{costs || 'FREE'}</div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                <button
                                    onClick={executeQueuedAction}
                                    disabled={!queuedAction || !selectedTarget || isProcessing}
                                    className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:from-slate-700 disabled:to-slate-600 disabled:cursor-not-allowed text-white font-black text-sm rounded-xl shadow-xl transition-all uppercase tracking-wider"
                                >
                                    {isProcessing ? "Executing..." : queuedAction && selectedTarget ? "Execute Action" : "Select Target & Action"}
                                </button>
                            </>
                        ) : (
                            <div className="py-8 text-center text-slate-600 text-[10px] font-black uppercase tracking-widest leading-relaxed">Awaiting Character <br/> Deployment</div>
                        )}
                    </div>

                    <div className="flex-1 min-h-0 p-6 bg-slate-950 border border-white/5 rounded-[2rem] flex flex-col shadow-2xl">
                         <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest border-b border-white/5 pb-4 shrink-0 flex justify-between items-center">Mechanical Feed <span className="text-[8px] bg-indigo-600 px-1.5 py-0.5 rounded italic">LIVE</span></h2>
                        <div className="flex-1 overflow-y-auto pt-4 space-y-3 font-mono text-[11px] scrollbar-thin scrollbar-thumb-white/5">
                            {logs.map(log => (
                                <div key={log.id} className={`flex gap-3 leading-relaxed opacity-0 animate-in fade-in duration-500 fill-mode-forwards`}>
                                    <span className={`shrink-0 font-black ${log.type === 'combat' ? 'text-red-500' : log.type === 'success' ? 'text-emerald-500' : log.type === 'error' ? 'text-red-400' : 'text-slate-600'}`}>[{log.type === 'combat' ? 'COM' : log.type.slice(0, 3).toUpperCase()}]</span>
                                    <span className={log.type === 'combat' ? 'text-slate-200' : 'text-slate-500'}>{log.message}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
