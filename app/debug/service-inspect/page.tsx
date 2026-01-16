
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
    Cpu,
    Zap
} from "lucide-react";

const MOCK_GAME_STATE = {
    currentSceneId: "throne_room_01",
    players: [{ id: "p1", name: "Kaelen", hp: 25, maxHp: 30, ac: 15 }],
    proximalEntities: [
        { id: "npc_guard", name: "Royal Guard", hp: 15, ac: 12 },
        { id: "item_chalice", name: "Golden Chalice", description: "A ruby-encrusted cup." }
    ],
    timeOfDay: "Evening",
    campaignSeed: { theme: "Grimdark Fantasy" }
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
    const [gameStateJson, setGameStateJson] = useState(JSON.stringify(MOCK_GAME_STATE, null, 2));

    // UI State
    const [leftPanelOpen, setLeftPanelOpen] = useState(true);
    const [rightPanelOpen, setRightPanelOpen] = useState(true);
    const [bottomPanelOpen, setBottomPanelOpen] = useState(false);
    const [bottomPanelHeight, setBottomPanelHeight] = useState(240);
    const [isResizing, setIsResizing] = useState(false);

    const registry = AI_SERVICE_REGISTRY;

    const runServiceStep = async (id: string, currentData: any) => {
        const start = Date.now();
        
        // Update local log to "running"
        setExecutionLog((prev: any[]) => {
            const existing = prev.find((p: any) => p.serviceId === id);
            if (existing) {
                return prev.map((p: any) => p.serviceId === id ? { ...p, status: "running", startTime: start } : p);
            }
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
                    options: id === selectedServiceId && promptOverride ? { promptOverride } : {}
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
                output: stepResult?.output 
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
            <aside className="w-64 border-r border-slate-800/50 bg-slate-900/40 backdrop-blur-xl flex flex-col p-6 z-50 sticky top-0 h-screen">
                <div className="flex items-center gap-3 mb-8">
                    <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
                        <Cpu className="w-4 h-4 text-white" />
                    </div>
                    <h1 className="text-xs font-black tracking-widest text-white uppercase">Neural_Map</h1>
                </div>

                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <Settings className="w-3 h-3" /> Endpoints
                </label>
                
                <div className="flex-1 overflow-y-auto pr-2 space-y-2 scrollbar-hide">
                    <div className="mb-6 space-y-2">
                         <h3 className="text-[9px] font-black text-slate-600 uppercase tracking-widest px-2">AI Services</h3>
                        {Object.values(registry).map(service => (
                            <button
                                key={service.id}
                                onClick={() => setSelectedServiceId(service.id)}
                                className={cn(
                                    "w-full text-left p-3 rounded-2xl border transition-all flex flex-col gap-1",
                                    selectedServiceId === service.id 
                                        ? "bg-indigo-500/10 border-indigo-500/40 shadow-lg shadow-indigo-500/5" 
                                        : "bg-slate-950/20 border-slate-800/30 hover:border-slate-700"
                                )}
                            >
                                <span className={cn("text-[10px] font-bold block truncate", selectedServiceId === service.id ? "text-indigo-300" : "text-slate-400")}>
                                    {service.id}
                                </span>
                                <span className="text-[8px] text-slate-600 font-mono uppercase">{service.model}</span>
                            </button>
                        ))}
                    </div>

                    <div className="space-y-2">
                        <h3 className="text-[9px] font-black text-slate-600 uppercase tracking-widest px-2">Engine Systems</h3>
                        {Object.values(ENGINE_SYSTEM_REGISTRY).map(system => (
                            <button
                                key={system.id}
                                onClick={() => setSelectedServiceId(system.id)}
                                className={cn(
                                    "w-full text-left p-3 rounded-2xl border transition-all flex flex-col gap-1",
                                    selectedServiceId === system.id 
                                        ? "bg-cyan-500/10 border-cyan-500/40 shadow-lg shadow-cyan-500/5" 
                                        : "bg-slate-950/20 border-slate-800/30 hover:border-slate-700"
                                )}
                            >
                                <span className={cn("text-[10px] font-bold block truncate", selectedServiceId === system.id ? "text-cyan-300" : "text-slate-400")}>
                                    {system.id}
                                </span>
                                <span className="text-[8px] text-slate-600 font-mono uppercase">DETERMINISTIC</span>
                            </button>
                        ))}
                    </div>
                </div>
            </aside>

            {/* Central Content Area (Red/Green Stack) */}
            <main className="flex-1 flex flex-col relative bg-slate-950/20">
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
                                    <div className="flex items-center gap-3 mb-2">
                                        <div className={cn(
                                            "w-2 h-2 rounded-full",
                                            log.status === "success" ? "bg-emerald-500" : log.status === "running" ? "bg-amber-500 animate-pulse" : "bg-red-500"
                                        )} />
                                        <span className="text-[10px] font-black text-slate-300 uppercase tracking-tighter">STEP_{i+1}: {log.serviceId}</span>
                                        <span className="text-[9px] text-slate-600 font-mono ml-auto">DELAY: {log.durationMs || 0}ms</span>
                                    </div>
                                    <div className="pl-5">
                                        <div className="bg-slate-950/50 border border-slate-800/30 rounded-2xl p-6">
                                            <pre className="text-[10px] text-indigo-300/80 leading-relaxed overflow-x-auto font-mono scrollbar-hide">
                                                {JSON.stringify(log.output, null, 2)}
                                            </pre>
                                        </div>
                                    </div>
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
            <aside className="w-80 border-l border-slate-800/50 bg-slate-900/40 backdrop-blur-xl flex flex-col p-6 z-50 sticky top-0 h-screen">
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
                            PROMPT_LOGIC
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
                </div>
            </aside>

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
        </div>
    );
}
