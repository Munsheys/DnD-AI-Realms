
"use client";

import { useState, useEffect } from "react";
import { AI_SERVICE_REGISTRY, AIServiceId, AIDataKey } from "@/lib/llm/aiServiceRegistry";
import { ENGINE_SYSTEM_REGISTRY, EngineSystemId } from "@/lib/engine/engineRegistry";
import { cn } from "@/lib/utils";
import { AIFlowCanvas } from "@/components/debug/AIFlowCanvas";
import { 
    ChevronRight, 
    ChevronLeft, 
    Layout, 
    Settings, 
    Terminal as TerminalIcon, 
    Play, 
    Database, 
    FileJson, 
    FileCode,
    Eye,
    EyeOff,
    Cpu,
    Zap,
    Sparkles
} from "lucide-react";

import { createStateMachine } from "@/lib/game/stateMachine";

// Helper to generate a fresh state on demand
const getInitialState = () => {
    // 1. Create base state machine
    const sm = createStateMachine("debug_camp_01", "debug_sess_01", {});
    
    // 2. Get the raw state object to modify
    let state = sm.getState();

    // 3. Hydrate with debug entities
    state.scene.location = "throne_room_01";
    
    // VALID LOCATION DATA
    state.entities["throne_room_01"] = { 
        id: "throne_room_01", 
        name: "The Great Hall", 
        description: "A grand hall with a high vaulted ceiling.",
        type: "location", 
        createdAt: Date.now(),
        createdBy: "system",
        status: "active",
        persistence: "persistent",
        lastModified: Date.now(),
        data: { 
            dangerLevel: 0.1,
            connectedLocationIds: [],
            isDiscovered: true,
            features: ["Throne", "Red Carpet"],
            difficultyRating: 1,
            sceneType: "MAIN_PATH",
            pathDepth: 1,
            branchTier: 0,
            branchDepth: 0,
            continuationAttempts: 0,
            branchForkAttempts: 0,
            x: 0, 
            y: 0,
            turnCounter: 0,
            maxDifficultyReached: 1,
            startingDangerLevel: 0.1,
            areaId: "castle_area",
            goal: { description: "None", status: "PENDING", requiredByEngine: false }
        } 
    };
    
    // VALID NPC GUARD
    state.entities["npc_guard"] = { 
        id: "npc_guard", 
        name: "Royal Guard", 
        description: "A loyal guard in shining armor.",
        type: "npc", 
        createdAt: Date.now(),
        createdBy: "system",
        status: "active",
        persistence: "scene-local",
        lastModified: Date.now(),
        data: { 
            race: "human",
            class: "fighter",
            level: 3,
            backstory: "A loyal guard.",
            background: { type: "soldier", name: "Guard", narrative: "Served in the war." },
            affinity: {},
            stats: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10 },
            baseStats: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10 },
            hp: 25,
            maxHp: 25,
            hitDieType: 10,
            xp: 0,
            gold: 10,
            skills: ["athletics", "intimidation"],
            spellSlots: {},
            restState: { 
                shortRestsAvailable: 2, 
                lastLongRest: Date.now(), 
                weaponActionCooldowns: {}, 
                spellSlots: {}, 
                hitDiceRemaining: 3 
            },
            resourcesId: "res_guard_01",
            inventoryId: "inv_guard_01",
            equippedSlots: {},
            equippedIds: [],
            knownSpellIds: [],
            relationship: "neutral",
            isAlive: true,
            occupation: "Royal Guard"
        } 
    };

    // Add Player manually since createStateMachine doesn't take players in args
    (state as any).players = [{ 
        id: "p1", 
        name: "Kaelen", 
        hp: 25, 
        maxHp: 30, 
        ac: 15,
        inventory: [
            { id: "item_sword_01", name: "Iron Shortsword", type: "weapon", equipped: true },
            { id: "item_potion_01", name: "Health Potion", type: "consumable", charges: 1 }
        ],
        traits: ["Brave", "Quick-Witted", "Noble Blood"],
        memories: [
            { id: "mem_01", name: "Saved the Blacksmith", description: "Owes you a favor in the next town." }
        ],
        stats: { str: 14, dex: 12, con: 14, int: 10, wis: 10, cha: 12 },
        classes: ["Fighter"],
        race: "Human"
    }];

    return state;
};

export default function AIServiceInspector() {
    const [selectedServiceId, setSelectedServiceId] = useState<AIServiceId | EngineSystemId>("intent-classifier");
    const [playerInput, setPlayerInput] = useState("I want to strike the guard with my sword");
    const [mockIntentValue, setMockIntentValue] = useState('{\n  "intent": "ATTACK",\n  "confidence": 0.95,\n  "reason": "Explicit hostile intent",\n  "actionText": "strikes the guard",\n  "targetEntityId": "npc_guard"\n}');
    const [useMockIntent, setUseMockIntent] = useState(false);
    const [promptOverride, setPromptOverride] = useState("");
    const [isRunning, setIsRunning] = useState(false);
    const [focusMode, setFocusMode] = useState(true);
    const [executionLog, setExecutionLog] = useState<any[]>([]);
    const [gameStateJson, setGameStateJson] = useState(JSON.stringify(getInitialState(), null, 2));
    const [expandedSteps, setExpandedSteps] = useState<Record<number, boolean>>({});
    const [expandedPrompts, setExpandedPrompts] = useState<Record<number, boolean>>({});
    const [promptModalOpen, setPromptModalOpen] = useState(false);
    const [selectedPromptData, setSelectedPromptData] = useState<{ serviceId: string; system?: string; prompt?: string } | null>(null);
    const [inspectedNode, setInspectedNode] = useState<{ id: string; output: any; debug: any } | null>(null);
    const [savedWorlds, setSavedWorlds] = useState<any[]>([]);
    const [activeProvider, setActiveProvider] = useState<"ollama" | "gemini">("ollama");
    const [engineAllowance, setEngineAllowance] = useState({ ollama: true, gemini: false });

    // ... (useEffect remains same) ...

    // Helper to inject merchant
    const injectTestMerchant = () => {
        try {
            const currentState = JSON.parse(gameStateJson);
            const merchantId = "npc_merchant_01";
            
            // Valid Merchant NPC
            currentState.entities[merchantId] = {
                id: merchantId,
                name: "Garrick the Trader",
                description: "A jovial merchant with many wares.",
                type: "npc",
                createdAt: Date.now(),
                createdBy: "system",
                status: "active",
                persistence: "scene-local",
                lastModified: Date.now(),
                data: {
                    race: "human",
                    class: "rogue", // arbitrary
                    level: 5,
                    backstory: "A traveling merchant.",
                    background: { type: "guild artisan", name: "Merchant", narrative: "Travels the lands." },
                    affinity: {},
                    stats: { str: 10, dex: 12, con: 12, int: 14, wis: 14, cha: 16 },
                    baseStats: { str: 10, dex: 12, con: 12, int: 14, wis: 14, cha: 16 },
                    hp: 30,
                    maxHp: 30,
                    hitDieType: 8,
                    xp: 0,
                    gold: 500,
                    skills: ["persuasion", "insight"],
                    spellSlots: {},
                    restState: { 
                        shortRestsAvailable: 2, 
                        lastLongRest: Date.now(), 
                        weaponActionCooldowns: {}, 
                        spellSlots: {}, 
                        hitDiceRemaining: 5 
                    },
                    resourcesId: "res_merch_01",
                    inventoryId: "inv_merch_01",
                    equippedSlots: {},
                    equippedIds: [],
                    knownSpellIds: [],
                    relationship: "neutral",
                    isAlive: true,
                    occupation: "Merchant",
                    shopType: "general",
                    stockInventoryId: "inv_merch_stock_01"
                }
            };
            
            // Allow player explicitly for trade test
            currentState.activeCombats = {}; // Clear combat
            currentState.sceneLocks = {}; // Clear locks
            
            setGameStateJson(JSON.stringify(currentState, null, 2));
            alert("Injected Test Merchant: Garrick");
        } catch (e) {
            alert("Failed to inject merchant: " + e);
        }
    };
    
    // Parse state safely for UI display
    const parsedStateRaw = (() => {
        try { return JSON.parse(gameStateJson); } catch { return null; }
    })();
    const player1 = parsedStateRaw?.players?.[0] || {};
    const inventory = player1?.inventory || [];
    const traits = player1?.traits || [];

    useEffect(() => {
        const fetchAllowance = async () => {
            try {
                const res = await fetch("/api/admin/engine-config");
                const data = await res.json();
                if (data.success && data.data.allowedProviders) {
                    const configData = data.data;
                    setEngineAllowance(configData.allowedProviders || { ollama: true, gemini: false });
                }
            } catch (e) {
                console.error("Failed to fetch engine config for provider toggles", e);
            }
        };
        fetchAllowance();
    }, []);

    // UI State
    const [leftPanelOpen, setLeftPanelOpen] = useState(true);
    const [rightPanelOpen, setRightPanelOpen] = useState(true);
    const [bottomPanelOpen, setBottomPanelOpen] = useState(false);
    const [bottomPanelHeight, setBottomPanelHeight] = useState(240);
    const [isResizing, setIsResizing] = useState(false);

    const categories = [
        "AI Gameplay Services",
        "Core Mechanics Engine",
        "Simulation & Generation",
        "Orchestration"
    ] as const;

    const allRegistryItems = { ...AI_SERVICE_REGISTRY, ...ENGINE_SYSTEM_REGISTRY };

    const registry = AI_SERVICE_REGISTRY;

    const runServiceStep = async (id: string, currentData: any) => {
        const start = Date.now();
        
        // Update local log to "running"
        setExecutionLog((prev: any[]) => {
            const existing = prev.find((p: any) => p.serviceId === id);
            if (existing) {
                return prev.map((p: any) => p.serviceId === id ? { ...p, status: "running", startTime: start } : p);
            }
            // Auto-expand new step
            const newIndex = prev.length;
            setExpandedSteps(curr => ({ ...curr, [newIndex]: true }));
            return [...prev, { serviceId: id, status: "running", startTime: start }];
        });

        try {
            const res = await fetch("/api/debug/service-inspect/run", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    serviceId: id,
                    input: currentData,
                    gameState: JSON.parse(gameStateJson),
                    options: id === selectedServiceId && promptOverride ? { promptOverride } : {},
                    provider: activeProvider
                })
            });

            const data = await res.json();
            if (!data.success) throw new Error(data.error);

            // Get the specific step result (last one)
            const stepResult = data.executionLog.find((l: any) => l.serviceId === id);
            
            setExecutionLog((prev: any[]) => prev.map((p: any) => p.serviceId === id ? { 
                ...p, 
                status: "success", 
                durationMs: Date.now() - start,
                output: stepResult?.output,
                debug: stepResult?.debug
            } : p));

            return stepResult?.output;
        } catch (e: any) {
            setExecutionLog((prev: any[]) => prev.map((p: any) => p.serviceId === id ? { ...p, status: "error", output: e.message } : p));
            throw e;
        }
    };

    const runService = async () => {
        setIsRunning(true);
        setExecutionLog([]);
        setBottomPanelOpen(true);
        
        try {
            const dataAccumulator = { 
                playerInput,
                ...(useMockIntent ? { mockIntent: JSON.parse(mockIntentValue) } : {})
            };

            const resolvedChain: (AIServiceId | EngineSystemId)[] = [];
            const addTargetAndDeps = (id: string) => {
                let spec: any = AI_SERVICE_REGISTRY[id as AIServiceId];
                if (!spec) spec = ENGINE_SYSTEM_REGISTRY[id as EngineSystemId];
                if (!spec) return;

                spec.requires.forEach((req: AIDataKey) => {
                    if (req === "playerInput") return;
                    
                    const aiProvider = Object.values(AI_SERVICE_REGISTRY).find(s => s.provides.includes(req));
                    if (aiProvider && !resolvedChain.includes(aiProvider.id)) {
                        addTargetAndDeps(aiProvider.id);
                    }

                    const engineProvider = Object.values(ENGINE_SYSTEM_REGISTRY).find(s => s.provides.includes(req));
                    if (engineProvider && !resolvedChain.includes(engineProvider.id)) {
                        addTargetAndDeps(engineProvider.id);
                    }
                });
                if (!resolvedChain.includes(id as AIServiceId | EngineSystemId)) resolvedChain.push(id as AIServiceId | EngineSystemId);
            };

            addTargetAndDeps(selectedServiceId);

            for (const stepId of resolvedChain) {
                const result = await runServiceStep(stepId, dataAccumulator);
                Object.assign(dataAccumulator, result);
            }

        } catch (e: any) {
            console.error("Chain execution failed", e);
        } finally {
            setIsRunning(false);
        }
    };

    // Resize Handler for Bottom Panel
    useEffect(() => {
        if (!isResizing) return;

        const handleMouseMove = (e: MouseEvent) => {
            const newHeight = window.innerHeight - e.clientY;
            // Min 48 (title bar), Max 85% of screen
            setBottomPanelHeight(Math.max(48, Math.min(newHeight, window.innerHeight * 0.85)));
        };

        const handleMouseUp = () => setIsResizing(false);

        window.addEventListener("mousemove", handleMouseMove);
        window.addEventListener("mouseup", handleMouseUp);
        return () => {
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mouseup", handleMouseUp);
        };
    }, [isResizing]);
    const [centerTrigger, setCenterTrigger] = useState(0);

    return (
        <div className="min-h-screen w-screen bg-[#020617] text-slate-200 font-sans flex overflow-x-hidden overflow-y-auto custom-scrollbar">
            {/* Left Sidebar: Endpoints (Purple-ish) */}
            <aside className="w-64 border-r border-slate-800/50 bg-slate-900/40 backdrop-blur-xl flex flex-col p-6 z-50 sticky top-0 h-screen flex-shrink-0">
                <div className="flex items-center gap-3 mb-8">
                    <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
                        <Cpu className="w-4 h-4 text-white" />
                    </div>
                    <h1 className="text-xs font-black tracking-widest text-white uppercase">Neural_Map</h1>
                </div>

                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <Settings className="w-3 h-3" /> Endpoints
                </label>
                
                <div className="flex-1 overflow-y-auto pr-2 space-y-8 scrollbar-hide">
                    {categories.map(category => {
                        const items = Object.values(allRegistryItems).filter(item => item.category === category);
                        if (items.length === 0) return null;

                        return (
                            <div key={category} className="space-y-3">
                                <h3 className="text-[9px] font-black text-slate-500 uppercase tracking-widest px-2 pb-1 border-b border-slate-800/50 flex justify-between items-center">
                                    {category}
                                    <span className="text-[8px] text-slate-700 font-mono">{items.length}</span>
                                </h3>
                                <div className="space-y-2">
                                    {items.map(item => {
                                        const isAI = item.hasOwnProperty('model');
                                        return (
                                            <button
                                                key={item.id}
                                                onClick={() => setSelectedServiceId(item.id)}
                                                className={cn(
                                                    "w-full text-left p-3 rounded-2xl border transition-all flex flex-col gap-1",
                                                    selectedServiceId === item.id 
                                                        ? (isAI ? "bg-indigo-500/10 border-indigo-500/40 shadow-lg shadow-indigo-500/5" : "bg-cyan-500/10 border-cyan-500/40 shadow-lg shadow-cyan-500/5")
                                                        : "bg-slate-950/20 border-slate-800/30 hover:border-slate-700"
                                                )}
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className={cn(
                                                        "text-[10px] font-bold block truncate", 
                                                        selectedServiceId === item.id 
                                                            ? (isAI ? "text-indigo-300" : "text-cyan-300") 
                                                            : "text-slate-400"
                                                    )}>
                                                        {item.id}
                                                    </span>
                                                    {isAI && <Cpu className="w-2.5 h-2.5 text-indigo-500/50" />}
                                                </div>
                                                <span className="text-[8px] text-slate-600 font-mono uppercase">
                                                    {isAI ? (item as any).model : "DETERMINISTIC"}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </aside>

            {/* Central Content Area (Red/Green Stack) */}
            <main className="flex-1 flex flex-col relative bg-slate-950/20 min-w-0 overflow-hidden">
                {/* Floating Header in Scroll Area */}
                <div className="sticky top-0 left-0 right-0 z-40 p-6 pointer-events-none">
                    <div className="flex justify-between items-center bg-slate-900/40 backdrop-blur-md border border-slate-800/50 p-4 rounded-3xl pointer-events-auto shadow-2xl">
                        <div className="flex items-center gap-3">
                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Active_Target:</span>
                            <span className="text-xs font-bold text-indigo-400 font-mono px-3 py-1 bg-indigo-500/10 rounded-full border border-indigo-500/20">
                                {selectedServiceId}
                            </span>
                        </div>

                        <div className="flex items-center gap-2">
                            {/* Provider Toggle */}
                            <div className="flex items-center bg-slate-950/50 border border-slate-800 rounded-full px-2 py-1 mr-2 gap-1 border-dashed">
                                <button 
                                    onClick={() => setActiveProvider("ollama")}
                                    className={cn(
                                        "px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest transition-all",
                                        activeProvider === "ollama" ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/20" : "text-slate-500 hover:text-slate-400"
                                    )}
                                >
                                    Ollama
                                </button>
                                <button 
                                    onClick={() => engineAllowance.gemini && setActiveProvider("gemini")}
                                    disabled={!engineAllowance.gemini}
                                    className={cn(
                                        "px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2",
                                        activeProvider === "gemini" ? "bg-emerald-600 text-white shadow-lg shadow-emerald-500/20" : "text-slate-500 hover:text-slate-400",
                                        !engineAllowance.gemini && "opacity-20 cursor-not-allowed"
                                    )}
                                >
                                    {activeProvider === "gemini" ? <Sparkles className="w-3 h-3 text-emerald-300" /> : <EyeOff className="w-3 h-3 opacity-30" />}
                                    Gemini
                                </button>
                            </div>

                            <button 
                                onClick={() => setCenterTrigger(p => p + 1)}
                                className="flex items-center gap-2 px-4 py-2 bg-slate-900/40 border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700 rounded-full transition-all text-[10px] font-black uppercase tracking-widest leading-none shadow-lg shadow-black/20"
                                title="Center on Active Node"
                            >
                                <Layout className="w-3.5 h-3.5" />
                                Center_View
                            </button>

                            <button 
                                onClick={() => setFocusMode(!focusMode)}
                                className={cn(
                                    "flex items-center gap-2 px-4 py-2 rounded-full border transition-all text-[10px] font-black uppercase tracking-widest leading-none",
                                    focusMode 
                                        ? "bg-indigo-500/20 border-indigo-500/50 text-indigo-300" 
                                        : "bg-slate-900/40 border-slate-800 text-slate-500 hover:border-slate-700"
                                )}
                            >
                                <Layout className="w-3.5 h-3.5" />
                                Focus_{focusMode ? "ON" : "OFF"}
                            </button>

                            <button 
                                onClick={runService}
                                disabled={isRunning}
                                className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800/80 disabled:text-slate-600 text-white rounded-full font-black text-xs transition-all flex items-center gap-3 active:scale-95 shadow-xl shadow-indigo-500/10"
                            >
                                {isRunning ? (
                                    <div className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                                ) : (
                                    <Play className="w-3.5 h-3.5 fill-current" />
                                )}
                                {isRunning ? "SEQ_RUNNING..." : "EXECUTE_CHAIN"}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Canvas Section (Red) */}
                <section className="h-[70vh] min-h-[600px] p-6 relative">
                    <AIFlowCanvas 
                        selectedServiceId={selectedServiceId}
                        executionSteps={executionLog}
                        isRunning={isRunning}
                        focusMode={focusMode}
                        centerTrigger={centerTrigger}
                        onNodeClick={(id, step) => {
                            if (step?.output || step?.debug) {
                                setInspectedNode({
                                    id,
                                    output: step.output,
                                    debug: step.debug
                                });
                            }
                        }}
                    />
                </section>

                {/* Execution Stream (Green) */}
                <section className="p-6 border-t border-slate-800/50">
                    <div className="bg-slate-900/40 backdrop-blur-xl border border-slate-800/50 rounded-[2.5rem] overflow-hidden flex flex-col shadow-2xl min-h-[400px]">
                        <div className="p-6 border-b border-slate-800/50 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_10px_#10b981]" />
                                <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-300 flex items-center gap-2">
                                    <TerminalIcon className="w-3.5 h-3.5 text-slate-500" /> Execution Stream
                                </h2>
                            </div>
                            <span className="text-[9px] font-mono text-slate-600">{executionLog.length} NEURAL_STEPS RESOLVED</span>
                        </div>

                        <div className="p-8 space-y-6">
                            {executionLog.map((log: any, i: number) => (
                                <div key={i} className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                                    <button 
                                        onClick={() => setExpandedSteps(prev => ({ ...prev, [i]: !prev[i] }))}
                                        className="w-full flex items-center gap-3 mb-2 hover:bg-slate-900/30 p-2 rounded-lg transition-colors group"
                                    >
                                        <div className={cn(
                                            "w-2 h-2 rounded-full flex-shrink-0",
                                            log.status === "success" ? "bg-emerald-500" : log.status === "running" ? "bg-amber-500 animate-pulse" : "bg-red-500"
                                        )} />
                                        <span className="text-[10px] font-black text-slate-300 uppercase tracking-tighter">STEP_{i+1}: {log.serviceId}</span>
                                        
                                        <div className="ml-auto flex items-center gap-3">
                                            {log.debug?.provider && (
                                                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-900 border border-slate-800 mr-2">
                                                    <span className={cn(
                                                        "text-[8px] font-black uppercase tracking-wider",
                                                        log.debug.provider === "gemini" ? "text-emerald-400" : "text-indigo-400"
                                                    )}>
                                                        {log.debug.provider}
                                                    </span>
                                                    {log.debug.model && (
                                                        <span className="text-[7px] text-slate-600 font-mono border-l border-slate-700 pl-1.5 ml-0.5 max-w-[80px] truncate">
                                                            {log.debug.model.replace("gemini-", "gem-").replace("llama", "llm-")}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                            <span className="text-[9px] text-slate-600 font-mono">DELAY: {log.durationMs || 0}ms</span>
                                            {expandedSteps[i] ? <ChevronRight className="w-3 h-3 text-slate-500 rotate-90 transition-transform" /> : <ChevronRight className="w-3 h-3 text-slate-500 transition-transform" />}
                                        </div>
                                    </button>
                                    
                                    {expandedSteps[i] && (
                                        <div className="pl-5">
                                            <div className="bg-slate-950/50 border border-slate-800/30 rounded-2xl p-6 relative group">
                                                <pre className="text-[10px] text-indigo-300/80 leading-relaxed overflow-x-auto font-mono scrollbar-hide max-h-[500px]">
                                                    {JSON.stringify(log.output, null, 2)}
                                                </pre>

                                                {/* Prompt Inspection Trigger */}
                                                {log.debug && (log.debug.system || log.debug.prompt) && (
                                                    <div className="absolute top-4 right-4 flex gap-2">
                                                        <button 
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedPromptData({
                                                                    serviceId: log.serviceId,
                                                                    system: log.debug.system,
                                                                    prompt: log.debug.prompt
                                                                });
                                                                setPromptModalOpen(true);
                                                            }}
                                                            className="px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest flex items-center gap-2 transition-all border bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700"
                                                            title="Inspect AI Prompt"
                                                        >
                                                            <Eye className="w-3 h-3" />
                                                            Inspect Prompt
                                                        </button>
                                                    </div>
                                                )}
                                                
                                                {/* Promotion Button for World Gen */}
                                                {log.serviceId === "world-generation" && log.status === "success" && (
                                                    <div className="absolute top-4 right-4 flex gap-2 opacity-100">
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                try {
                                                                    const sceneMap = log.output.sceneMap;
                                                                    if (!sceneMap) return;
                                                                    const entryId = Object.keys(sceneMap).sort()[0];
                                                                    setSavedWorlds(prev => [...prev, {
                                                                        entities: sceneMap,
                                                                        entryPoint: entryId,
                                                                        timestamp: Date.now()
                                                                    }]);
                                                                } catch (e: any) {
                                                                    alert("Failed to save snapshot: " + e.message);
                                                                }
                                                            }}
                                                            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-lg text-[9px] font-black uppercase tracking-widest flex items-center gap-2"
                                                        >
                                                            <Zap className="w-3 h-3" />
                                                            Save Snapshot
                                                        </button>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation(); // Prevent collapse
                                                                try {
                                                                    const currentState = JSON.parse(gameStateJson);
                                                                    const sceneMap = log.output.sceneMap;
                                                                    if (!sceneMap) return;

                                                                    // 1. Merge Entities
                                                                    const mergedEntities = { ...currentState.entities, ...sceneMap };
                                                                    
                                                                    // 2. Find Entry Point (loc-1 or lowest ID)
                                                                    const entryId = Object.keys(sceneMap).sort()[0];

                                                                    // 3. Update State
                                                                    const newState = {
                                                                        ...currentState,
                                                                        entities: mergedEntities,
                                                                        scene: {
                                                                            ...currentState.scene,
                                                                            location: entryId
                                                                        }
                                                                    };
                                                                    
                                                                    setGameStateJson(JSON.stringify(newState, null, 2));
                                                                    alert(`Promoted ${Object.keys(sceneMap).length} nodes to System Context.`);
                                                                } catch (e: any) {
                                                                    alert("Failed to promote context: " + e.message);
                                                                }
                                                            }}
                                                            className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg text-[9px] font-black uppercase tracking-widest flex items-center gap-2"
                                                        >
                                                            <Database className="w-3 h-3" />
                                                            Promote to Context
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                            {isRunning && (
                                <div className="flex items-center gap-3 animate-pulse px-2 py-4">
                                    <div className="w-2 h-2 bg-indigo-500 rounded-full shadow-[0_0_10px_#6366f1]" />
                                    <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest">Awaiting Neural Response...</span>
                                </div>
                            )}
                            {!executionLog.length && !isRunning && (
                                <div className="h-64 flex flex-col items-center justify-center opacity-10 gap-4">
                                    <TerminalIcon className="w-12 h-12 text-slate-400" />
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em]">Ready_For_Sequence</p>
                                </div>
                            )}
                        </div>
                    </div>
                </section>
            </main>

            {/* Right Sidebar: Context (Blue-ish) */}
            <aside className="w-80 border-l border-slate-800/50 bg-slate-900/40 backdrop-blur-xl flex flex-col p-6 z-50 sticky top-0 h-screen flex-shrink-0">
                <div className="flex items-center gap-3 mb-8">
                    <Database className="w-4 h-4 text-indigo-400" />
                    <h1 className="text-xs font-black tracking-widest text-white uppercase">System_State</h1>
                </div>

                <div className="flex-1 overflow-y-auto pr-2 space-y-8 scrollbar-hide">
                    <section className="space-y-4">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                             INPUT_VECTORS
                        </label>
                        <div className="space-y-4">
                            <div>
                                <label className="text-[9px] text-slate-500 block mb-1.5 uppercase font-bold tracking-tighter opacity-50">Player Input</label>
                                <textarea 
                                    value={playerInput}
                                    onChange={e => setPlayerInput(e.target.value)}
                                    className="w-full h-24 bg-slate-950/50 border border-slate-800/50 rounded-2xl p-4 text-[11px] text-indigo-100 outline-none resize-none focus:border-indigo-500/50 transition-all font-medium"
                                />
                            </div>
                            <div>
                                <label className="text-[9px] text-slate-500 block mb-1.5 uppercase font-bold tracking-tighter opacity-50">Game State</label>
                                <textarea 
                                    value={gameStateJson}
                                    onChange={e => setGameStateJson(e.target.value)}
                                    className="w-full h-48 bg-slate-950/50 border border-slate-800/50 rounded-2xl p-4 text-[10px] text-slate-500 font-mono outline-none resize-none focus:border-indigo-500/50 transition-all scrollbar-hide"
                                />
                            </div>
                        </div>
                    </section>



                    <section className="pt-6 border-t border-slate-800/50 space-y-4">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                             BASELINE_DATA
                        </label>
                        <div className="flex gap-2 mb-2">
                             <button className="flex-1 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[8px] font-black uppercase tracking-widest shadow-sm">Lib_Reference</button>
                             <button className="flex-1 py-1.5 rounded-lg bg-slate-800 text-slate-400 border border-slate-700 text-[8px] font-black uppercase tracking-widest">Player_State</button>
                        </div>
                        <div className="bg-slate-950/40 p-4 rounded-2xl border border-slate-800/50 space-y-3">
                            <div>
                                <h4 className="text-[8px] font-black text-slate-600 uppercase mb-1.5 tracking-tighter">Current_Inventory</h4>
                                <div className="space-y-1">
                                    {inventory.map((item: any) => (
                                        <div key={item.id} className="text-[9px] text-slate-400 flex items-center justify-between font-mono bg-slate-900/40 px-2 py-1 rounded">
                                            <span>{item.name}</span>
                                            <span className="text-[7px] opacity-40 italic">{item.type}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <h4 className="text-[8px] font-black text-slate-600 uppercase mb-1.5 tracking-tighter">Active_Traits</h4>
                                <div className="flex flex-wrap gap-1">
                                    {traits.map((t: string) => (
                                        <span key={t} className="px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-500 text-[8px] font-mono">{t}</span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="pt-6 border-t border-slate-800/50 space-y-4">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                            PROMPT_LOGIC_OVERRIDE
                        </label>
                        <textarea 
                            placeholder="Injection rules..."
                            value={promptOverride}
                            onChange={e => setPromptOverride(e.target.value)}
                            className="w-full h-32 bg-slate-950/40 shadow-inner border border-slate-800/50 rounded-2xl p-4 text-[10px] text-indigo-400 font-mono outline-none resize-none focus:border-indigo-500/40 transition-all"
                        />
                    </section>

                    <section className="pt-6 border-t border-slate-800/50 space-y-4">
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] text-slate-500 font-black uppercase">Mock_Intent</span>
                            <button 
                                onClick={() => setUseMockIntent(!useMockIntent)}
                                className={cn("w-9 h-5 rounded-full p-1 transition-colors", useMockIntent ? "bg-indigo-600" : "bg-slate-800")}
                            >
                                <div className={cn("w-3 h-3 bg-white rounded-full transition-transform", useMockIntent ? "translate-x-4" : "")} />
                            </button>
                        </div>
                        {useMockIntent && (
                            <textarea 
                                value={mockIntentValue}
                                onChange={e => setMockIntentValue(e.target.value)}
                                className="w-full h-32 bg-slate-950/80 border border-indigo-500/20 rounded-2xl p-4 text-[10px] text-indigo-400 font-mono outline-none resize-none animate-in fade-in"
                            />
                        )}
                    </section>

                    <section className="pt-6 border-t border-slate-800/50 space-y-4">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                             SAVED_ENVIRONMENTS
                        </label>
                        <div className="space-y-2">
                            {savedWorlds.length === 0 ? (
                                <p className="text-[8px] text-slate-600 italic px-4">No snapshots saved...</p>
                            ) : (
                                savedWorlds.map((world, idx) => (
                                    <div key={idx} className="group flex items-center gap-2 px-2">
                                        <button
                                            onClick={() => {
                                                const currentState = JSON.parse(gameStateJson);
                                                const newState = {
                                                    ...currentState,
                                                    entities: { ...currentState.entities, ...world.entities },
                                                    scene: {
                                                        ...currentState.scene,
                                                        location: world.entryPoint
                                                    }
                                                };
                                                setGameStateJson(JSON.stringify(newState, null, 2));
                                            }}
                                            className="flex-1 text-left p-2.5 rounded-xl bg-slate-950/40 border border-slate-800/50 hover:border-indigo-500/50 transition-all flex flex-col gap-0.5"
                                        >
                                            <span className="text-[9px] font-bold text-slate-300">World_{idx + 1}</span>
                                            <span className="text-[7px] text-slate-500 font-mono">{Object.keys(world.entities).length} NODES</span>
                                        </button>
                                        <button
                                            onClick={() => setSavedWorlds(prev => prev.filter((_, i) => i !== idx))}
                                            className="opacity-0 group-hover:opacity-100 p-2 text-slate-600 hover:text-red-400 transition-all text-xs"
                                        >
                                            ×
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    </section>
                </div>
            </aside>

            {/* Prompt Inspection Modal */}
            {promptModalOpen && selectedPromptData && (
                <div 
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in"
                    onClick={() => setPromptModalOpen(false)}
                >
                    <div 
                        className="w-full max-w-5xl max-h-[90vh] bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl overflow-hidden flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="p-6 border-b border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <FileCode className="w-5 h-5 text-indigo-400" />
                                <h2 className="text-sm font-black uppercase tracking-widest text-white">Neural Prompt Inspection</h2>
                            </div>
                            <button 
                                onClick={() => setPromptModalOpen(false)}
                                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition-all flex items-center justify-center"
                            >
                                ×
                            </button>
                        </div>

                        {/* Service Badge */}
                        <div className="px-6 pt-4">
                            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/30">
                                <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">Source Service</span>
                                <span className="text-xs font-bold text-indigo-300 font-mono">{selectedPromptData.serviceId}</span>
                            </div>
                        </div>

                        {/* Modal Content */}
                        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                            {selectedPromptData.system && (
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-1">System Instructions</label>
                                    <div className="bg-slate-950/60 border border-slate-800/50 rounded-2xl p-6 text-xs text-slate-300 font-mono leading-relaxed whitespace-pre-wrap">
                                        {selectedPromptData.system}
                                    </div>
                                </div>
                            )}

                            {selectedPromptData.prompt && (
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-1">User Message / Input Context</label>
                                    <div className="bg-slate-950/60 border border-slate-800/50 rounded-2xl p-6 text-xs text-indigo-300/90 font-mono leading-relaxed whitespace-pre-wrap">
                                        {selectedPromptData.prompt}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <style jsx>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: #33415550;
                    border-radius: 10px;
                }
                .scrollbar-hide::-webkit-scrollbar {
                    display: none;
                }
            `}</style>
            {/* Node Inspection Modal */}
            {inspectedNode && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-8" onClick={() => setInspectedNode(null)}>
                    <div className="bg-slate-900 border border-slate-700/50 rounded-2xl w-full max-w-4xl h-[80vh] flex flex-col shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between p-6 border-b border-slate-800 bg-slate-950/50">
                            <div>
                                <h2 className="text-xl font-bold text-white flex items-center gap-3">
                                    <FileJson className="w-5 h-5 text-indigo-400" />
                                    {inspectedNode.id}
                                </h2>
                                <p className="text-slate-500 text-xs font-mono mt-1">DATA_INSPECTION_LAYER</p>
                            </div>
                            <button onClick={() => setInspectedNode(null)} className="text-slate-400 hover:text-white transition-colors">Close</button>
                        </div>
                        <div className="flex-1 overflow-hidden flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-slate-800">
                            <div className="flex-1 p-0 flex flex-col overflow-hidden">
                                <div className="p-3 bg-indigo-500/10 border-b border-indigo-500/10 text-[10px] font-black uppercase text-indigo-300 tracking-widest">
                                    Primary Output
                                </div>
                                <div className="flex-1 overflow-auto p-4 bg-slate-950/30">
                                    <pre className="font-mono text-xs text-emerald-400 leading-relaxed whitespace-pre-wrap">
                                        {JSON.stringify(inspectedNode.output, null, 2)}
                                    </pre>
                                </div>
                            </div>
                            <div className="flex-1 p-0 flex flex-col overflow-hidden bg-slate-950/20">
                                <div className="p-3 bg-slate-800/50 border-b border-slate-800 text-[10px] font-black uppercase text-slate-400 tracking-widest">
                                    Metadata & Trace
                                </div>
                                <div className="flex-1 overflow-auto p-4">
                                     <pre className="font-mono text-xs text-slate-400 leading-relaxed whitespace-pre-wrap">
                                        {JSON.stringify(inspectedNode.debug, null, 2)}
                                    </pre>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
