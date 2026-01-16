"use client";

import { useState, useEffect, useRef } from "react";
import { AI_SERVICE_REGISTRY } from "@/lib/llm/aiServiceRegistry";

interface ServiceState {
  id: string;
  status: "WAITING" | "RUNNING" | "COMPLETED" | "SKIPPED" | "ERROR";
  blockedBy: string[];
  duration?: number;
  output?: any;
}

export default function DMSandboxV4() {
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [serviceStates, setServiceStates] = useState<Record<string, ServiceState>>({});
  const [availableData, setAvailableData] = useState<string[]>([]);
  const [isBootstrapping, setIsBootstrapping] = useState(false);
  
  // New States for UI Enhancements
  const [liveDurations, setLiveDurations] = useState<Record<string, number>>({});
  const [inspectedServiceId, setInspectedServiceId] = useState<string | null>(null);
  const [inspectedEntityId, setInspectedEntityId] = useState<string | null>(null);
  const [totalTimer, setTotalTimer] = useState(0);
  const bootstrapStartTime = useRef<number | null>(null);
  
  // Timer Logic
  useEffect(() => {
    const interval = setInterval(() => {
        const now = Date.now();
        
        // Update live durations for running services
        setLiveDurations(prev => {
            const next = { ...prev };
            let changed = false;
            
            Object.entries(serviceStates).forEach(([id, state]) => {
                if (state.status === "RUNNING") {
                    // Approximate startTime if not provided by backend yet (polling lag)
                    const startTime = (state as any).startTime || now; 
                    next[id] = now - startTime;
                    changed = true;
                } else if (state.status === "COMPLETED" || state.status === "ERROR") {
                    if (state.duration) {
                        next[id] = state.duration;
                        changed = true;
                    }
                }
            });
            
            return changed ? next : prev;
        });

        // Update total bootstrap timer
        if (campaignId && bootstrapStartTime.current) {
            const isAnyRunning = Object.values(serviceStates).some(s => s.status === "RUNNING");
            const isAllDone = Object.values(serviceStates).every(s => ["COMPLETED", "ERROR", "SKIPPED"].includes(s.status));
            
            if (isAnyRunning || !isAllDone) {
                setTotalTimer(now - bootstrapStartTime.current);
            }
        }
    }, 50);

    return () => clearInterval(interval);
  }, [serviceStates, campaignId]);

  // Bootstrap on load
  useEffect(() => {
    const bootstrap = async () => {
        setIsBootstrapping(true);
        bootstrapStartTime.current = Date.now();
        try {
            const res = await fetch("/api/debug/sandbox/bootstrap", { 
                method: "POST",
                body: JSON.stringify({ baseState: {} }) 
            });
            const data = await res.json();
            if (data.success) {
                setCampaignId(data.campaignId);
            }
        } catch (e) {
            console.error("Bootstrap failed", e);
        } finally {
            setIsBootstrapping(false);
        }
    };
    bootstrap();

    // Cleanup on unload
    const cleanup = () => {
        if (campaignId) {
            navigator.sendBeacon("/api/debug/sandbox/scheduler", JSON.stringify({ campaignId, action: "destroy" }));
        }
    };
    window.addEventListener("beforeunload", cleanup);
    return () => {
        window.removeEventListener("beforeunload", cleanup);
        cleanup(); // Also clean up on component unmount
    };
  }, []);

  // Poll Scheduler
  useEffect(() => {
      if (!campaignId) return;
      
      const poll = async () => {
          try {
              const res = await fetch(`/api/debug/sandbox/scheduler?campaignId=${campaignId}`);
              if (res.ok) {
                  const data = await res.json();
                  setServiceStates(data.services);
                  setAvailableData(data.availableData);
              }
          } catch (e) {
              console.error("Poll failed", e);
          }
      };
      
      const interval = setInterval(poll, 1000);
      return () => clearInterval(interval);
  }, [campaignId]);

  const handleReset = async () => {
      if (campaignId) {
          await fetch("/api/debug/sandbox/scheduler", {
              method: "POST",
              body: JSON.stringify({ campaignId, action: "destroy" })
          });
          window.location.reload();
      }
  };

  const inspectedService = inspectedServiceId ? serviceStates[inspectedServiceId] : null;

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-100 font-mono text-sm overflow-hidden">
      {/* Header */}
      <header className="flex justify-between items-center border-b border-slate-800 p-3 bg-slate-900 z-10">
        <div className="flex items-center gap-4">
            <h1 className="text-lg font-bold text-indigo-400">DM SANDBOX v4</h1>
            <span className="px-2 py-0.5 bg-amber-950 text-amber-300 text-[10px] rounded border border-amber-800 uppercase">Ephemeral • Opportunistic AI</span>
            <div className="flex items-center gap-2 px-3 border-l border-slate-700 ml-2">
                <span className="text-[10px] text-slate-500 uppercase">Total Execution:</span>
                <span className="text-emerald-400 font-bold">{(totalTimer / 1000).toFixed(2)}s</span>
            </div>
        </div>
        <div>
            <button onClick={handleReset} className="px-3 py-1 bg-red-900/30 border border-red-900 text-red-400 text-xs hover:bg-red-900/50 transition-colors">
                RESET SANDBOX
            </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        {/* LEFT COLUMN: SERVICE GRID */}
        <div className="w-2/3 flex flex-col border-r border-slate-800 bg-slate-950/50">
          <div className="p-4 overflow-y-auto">
            <h2 className="text-xs font-bold text-slate-500 mb-4 uppercase tracking-wider flex justify-between">
                <span>Opportunistic Scheduler</span>
                <span className="text-[10px] lowercase font-normal opacity-50">Click service to inspect</span>
            </h2>
            <div className="grid grid-cols-2 gap-4">
                {Object.values(AI_SERVICE_REGISTRY).map(spec => {
                    const state = serviceStates[spec.id] || { status: "WAITING", blockedBy: spec.requires };
                    const isBlocked = state.status === "WAITING" && state.blockedBy.length > 0;
                    const liveDuration = liveDurations[spec.id] || 0;
                    const isInspected = inspectedServiceId === spec.id;
                    
                    return (
                        <div 
                          key={spec.id} 
                          onClick={() => setInspectedServiceId(spec.id)}
                          className={`border rounded p-3 relative overflow-hidden transition-all duration-300 cursor-pointer group ${
                            isInspected ? "ring-2 ring-indigo-500/50 scale-[1.02] z-10" : "hover:border-slate-600"
                          } ${
                            state.status === "RUNNING" ? "border-indigo-500 bg-indigo-900/20 shadow-[0_0_15px_rgba(99,102,241,0.3)]" :
                            state.status === "COMPLETED" ? "border-emerald-500 bg-emerald-900/20" :
                            isBlocked ? "border-slate-800 bg-slate-900 opacity-60" :
                            "border-slate-700 bg-slate-800"
                        }`}>
                            {/* Status Stripe */}
                            <div className={`absolute left-0 top-0 bottom-0 w-1 ${
                                 state.status === "RUNNING" ? "bg-indigo-500 animate-pulse" :
                                 state.status === "COMPLETED" ? "bg-emerald-500" :
                                 "bg-slate-700"
                            }`} />
                            
                            <div className="pl-3">
                                <div className="flex justify-between items-center mb-1">
                                    <span className={`font-bold ${
                                        state.status === "RUNNING" ? "text-indigo-300" :
                                        state.status === "COMPLETED" ? "text-emerald-300" :
                                        "text-slate-400"
                                    }`}>{spec.id}</span>
                                    <span className="text-[10px] bg-black/40 px-1 rounded text-slate-500">{spec.model}</span>
                                </div>
                                
                                {/* Run Time */}
                                <div className={`text-xs font-mono mb-2 ${
                                    state.status === "RUNNING" ? "text-indigo-400 animate-pulse" : 
                                    state.status === "COMPLETED" ? "text-emerald-400" : 
                                    "text-slate-600"
                                }`}>
                                    {liveDuration > 0 ? (liveDuration / 1000).toFixed(2) : "0.00"}s
                                    {state.status === "RUNNING" && <span className="ml-2 text-[10px]">active...</span>}
                                </div>

                                {/* Dependencies */}
                                <div className="space-y-1">
                                    {spec.requires.map(req => {
                                        const hasData = availableData.includes(req);
                                        return (
                                            <div key={req} className="flex items-center gap-1 text-[10px]">
                                                <div className={`w-1.5 h-1.5 rounded-full ${hasData ? "bg-emerald-500" : "bg-red-500"}`} />
                                                <span className={hasData ? "text-slate-400" : "text-red-400 line-through decoration-red-900"}>
                                                    {req}
                                                </span>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
          </div>
          
          {/* BOTTOM: SYSTEM STATUS */}
          <div className="mt-auto border-t border-slate-800 p-4 bg-slate-900/50">
             <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_#10b981]" />
                <div>
                   <div className="text-xs font-bold text-slate-300 uppercase leading-none">System Operational</div>
                   <div className="text-[10px] text-slate-500">ID: {campaignId || "pending..."}</div>
                </div>
             </div>
          </div>
        </div>

        {/* RIGHT COLUMN: SERVICE INSPECTOR */}
        <div className="w-1/3 border-l border-slate-800 bg-slate-900/30 flex flex-col">
            <div className="p-4 border-b border-slate-800 bg-slate-900">
                <h2 className="text-xs font-bold text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                    <span className="w-2 h-2 bg-indigo-500 rounded-sm" />
                    Service Inspector
                </h2>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
                {!inspectedServiceId ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-600 text-center space-y-2 opacity-50">
                        <div className="text-3xl">🔍</div>
                        <p>Select a service to inspect its live data and LLM outputs.</p>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {/* Service Header Info */}
                        <section>
                            <label className="text-[10px] text-slate-500 uppercase font-bold block mb-1">Target Service</label>
                            <div className="text-xl font-bold text-indigo-300">{inspectedServiceId}</div>
                            <div className="text-xs text-slate-400 mt-1">{(AI_SERVICE_REGISTRY as any)[inspectedServiceId as any]?.description}</div>
                        </section>

                        {/* Status Block */}
                        <section className="bg-slate-800/50 border border-slate-700 rounded p-3">
                            <div className="flex justify-between items-center text-xs">
                                <span className="text-slate-400">Current Status:</span>
                                <span className={`font-bold ${
                                    inspectedService?.status === "COMPLETED" ? "text-emerald-400" :
                                    inspectedService?.status === "RUNNING" ? "text-indigo-400" :
                                    "text-slate-500"
                                }`}>{inspectedService?.status || "WAITING"}</span>
                            </div>
                        </section>

                        {/* Output Block (Deep Context) */}
                        {inspectedService?.status === "COMPLETED" ? (
                            <section className="space-y-4">
                                <h3 className="text-[10px] text-slate-500 uppercase font-bold border-b border-slate-800 pb-1">Service Outputs</h3>
                                
                                {inspectedServiceId === "entity-populator" ? (
                                    <div className="space-y-2">
                                        {(inspectedService.output?.entitiesResolved || []).map((proposal: any, idx: number) => {
                                            const isExpanded = inspectedEntityId === `${inspectedServiceId}-${idx}`;
                                            return (
                                                <div key={idx} className="border border-slate-800 rounded overflow-hidden">
                                                    <div 
                                                        onClick={() => setInspectedEntityId(isExpanded ? null : `${inspectedServiceId}-${idx}`)}
                                                        className="bg-slate-800 p-2 text-xs flex justify-between items-center cursor-pointer hover:bg-slate-700"
                                                    >
                                                        <span className="text-emerald-300 font-bold">{proposal.entity?.name || "Unnamed Entity"}</span>
                                                        <span className="text-[10px] text-slate-500 uppercase">{proposal.entityType}</span>
                                                    </div>
                                                    {isExpanded && (
                                                        <div className="p-2 bg-slate-900/50 text-[10px] space-y-2 border-t border-slate-800">
                                                            <div className="text-slate-400 italic">" {proposal.reason} "</div>
                                                            <div className="grid grid-cols-2 gap-2 text-slate-300">
                                                                <div>HP: {proposal.entity?.hp} / {proposal.entity?.maxHp}</div>
                                                                <div>AC: {proposal.entity?.ac}</div>
                                                                <div className="col-span-2">
                                                                    <span className="text-slate-500">Stats:</span> {JSON.stringify(proposal.entity?.stats)}
                                                                </div>
                                                            </div>
                                                            <pre className="p-2 bg-black/40 rounded text-[9px] text-emerald-500/70 overflow-x-auto">
                                                                {JSON.stringify(proposal.entity, null, 2)}
                                                            </pre>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : inspectedServiceId === "world-narrator" ? (
                                    <div className="bg-slate-950 p-4 border border-slate-800 rounded">
                                        <div className="text-xs text-slate-300 leading-relaxed italic border-l-2 border-indigo-500 pl-4 py-1">
                                            {inspectedService.output?.narration || "No narration text provided."}
                                        </div>
                                    </div>
                                ) : (
                                    <pre className="p-3 bg-slate-950 border border-slate-800 rounded text-[10px] text-indigo-300 overflow-x-auto">
                                        {JSON.stringify(inspectedService.output, null, 2)}
                                    </pre>
                                )}
                            </section>
                        ) : (
                            <div className="py-8 text-center text-slate-700 italic text-xs">
                                Waiting for service completion to reveal data...
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
      </main>
    </div>
  );
}
