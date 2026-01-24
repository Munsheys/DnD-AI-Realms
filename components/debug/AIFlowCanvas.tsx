"use client";

import React, { useMemo, useEffect, useState, useRef } from "react";
import { AIServiceId, AI_SERVICE_REGISTRY, AIDataKey } from "@/lib/llm/aiServiceRegistry";
import { EngineSystemId, ENGINE_SYSTEM_REGISTRY } from "@/lib/engine/engineRegistry";
import { cn } from "@/lib/utils";
import { Cpu, Zap, Database, Terminal, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";

interface ExecutionStep {
  serviceId: AIServiceId | EngineSystemId;
  status: "pending" | "running" | "success" | "error" | "skipped";
  durationMs?: number;
  startTime?: number;
  output?: any;
  debug?: any;
}

interface AIFlowCanvasProps {
  selectedServiceId: AIServiceId | EngineSystemId;
  executionSteps: ExecutionStep[];
  isRunning: boolean;
  focusMode?: boolean;
  centerTrigger?: number;
  onNodeClick?: (serviceId: AIServiceId | EngineSystemId, step?: ExecutionStep) => void;
}

// Layout constants
const LAYER_WIDTH = 300;
const NODE_HEIGHT = 80;
const NODE_WIDTH = 200;
const VERTICAL_GAP = 160;

// External "Consumer" Nodes
const EXTERNAL_CONSUMERS: Record<string, AIDataKey[]> = {
  "Engine Resolution": ["engineDirective"],
  "UI Chat Feed": ["narration", "npcDialogue"],
  "World Map API": ["sceneDraft"],
  "Entity Tracking": ["entitiesResolved"],
};

// Static "Foundation" Nodes
const STATIC_INPUTS: Record<string, AIDataKey[]> = {
  "Reference DB": ["referenceDB"],
  "Player Profile": ["playerData"],
  "World Seeds": ["campaignSeed"],
};

// Link coloring based on data type
const DATA_TYPE_COLORS: Record<AIDataKey, string> = {
  playerInput: "#94a3b8", // Slate
  sceneDraft: "#818cf8", // Indigo
  entitiesResolved: "#2dd4bf", // Teal
  engineDirective: "#10b981", // Emerald
  intent: "#fbbf24", // Amber
  narration: "#a78bfa", // Violet
  npcDialogue: "#f472b6", // Pink
  combatResult: "#ef4444", // Red
  diceRoll: "#38bdf8", // Sky
  worldConfig: "#64748b", // Slate
  sceneMap: "#06b6d4", // Cyan
  heartbeat: "#f43f5e", // Rose
  gatekeeperDecision: "#fb923c", // Orange
  playerData: "#facc15", // Yellow
  referenceDB: "#34d399", // Emerald
  campaignSeed: "#818cf8", // Indigo
};

export function AIFlowCanvas({ selectedServiceId, executionSteps, isRunning, focusMode = false, centerTrigger = 0, onNodeClick }: AIFlowCanvasProps) {
  const [now, setNow] = useState(Date.now());
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [hoveredLink, setHoveredLink] = useState<number | null>(null);

  // Zoom and Pan State
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 0.8 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // 1. Dependency Chain Analysis
  const relevantIds = useMemo(() => {
    if (!focusMode) return null;

    const ids = new Set<string>([selectedServiceId, "Player Input"]);
    
    // Upstream (Dependencies)
    const addDeps = (id: string) => {
        let spec: any = AI_SERVICE_REGISTRY[id as AIServiceId];
        if (!spec) spec = ENGINE_SYSTEM_REGISTRY[id as EngineSystemId];
        if (!spec) return;

        spec.requires.forEach((req: AIDataKey) => {
            if (req === "playerInput") return;
            
            // Check AI Services
            const aiProvider = Object.values(AI_SERVICE_REGISTRY).find(s => s.provides.includes(req));
            if (aiProvider && !ids.has(aiProvider.id)) {
                ids.add(aiProvider.id);
                addDeps(aiProvider.id);
            }

            // Check Engine Systems
            const engineProvider = Object.values(ENGINE_SYSTEM_REGISTRY).find(s => s.provides.includes(req));
            if (engineProvider && !ids.has(engineProvider.id)) {
                ids.add(engineProvider.id);
                addDeps(engineProvider.id);
            }
        });
    };
    addDeps(selectedServiceId);

    // Downstream (Dependents & Consumers)
    let focusSpec: any = AI_SERVICE_REGISTRY[selectedServiceId as AIServiceId];
    if (!focusSpec) focusSpec = ENGINE_SYSTEM_REGISTRY[selectedServiceId as EngineSystemId];

    if (focusSpec) {
        focusSpec.provides.forEach((prov: AIDataKey) => {
            // Check AI Dependents
            Object.values(AI_SERVICE_REGISTRY).forEach(other => {
                if (other.requires.includes(prov) && !ids.has(other.id)) {
                    ids.add(other.id);
                }
            });
            // Check Engine Dependents
            Object.values(ENGINE_SYSTEM_REGISTRY).forEach(other => {
                if (other.requires.includes(prov) && !ids.has(other.id)) {
                    ids.add(other.id);
                }
            });
            Object.entries(EXTERNAL_CONSUMERS).forEach(([consumer, keys]) => {
                if (keys.includes(prov)) ids.add(consumer);
            });
        });
    }

    return ids;
  }, [selectedServiceId, focusMode]);

  // 2. Node Positions
  const nodeLayout = useMemo(() => {
    const layout: Record<string, { x: number; y: number; type: "service" | "consumer" | "input" | "static" }> = {};
    
    // ROW -1: Foundation Data
    Object.keys(STATIC_INPUTS).forEach((id, i) => {
      layout[id] = { x: 50 + i * 250, y: -100, type: "static" };
    });

    // ROW 0: Input & Pre-processing
    layout["Player Input"] = { x: 50, y: 100, type: "input" };
    layout["intent-classifier"] = { x: LAYER_WIDTH + 100, y: 100, type: "service" };
    layout["action-gatekeeper"] = { x: (LAYER_WIDTH + 100) * 2, y: 100, type: "service" };

    // ROW 1: Logic & Gatekeeping
    layout["scene-generator"] = { x: 50, y: 300, type: "service" };
    layout["rule-interpreter"] = { x: LAYER_WIDTH + 50, y: 300, type: "service" };
    layout["world-generation"] = { x: LAYER_WIDTH * 2 + 50, y: 300, type: "service" };

    // ROW 2: Mechanics & Resolution
    layout["dice-engine"] = { x: 100, y: 550, type: "service" };
    layout["combat-engine"] = { x: LAYER_WIDTH + 100, y: 550, type: "service" };
    layout["action-resolver"] = { x: LAYER_WIDTH * 2 + 100, y: 550, type: "service" };
    layout["rest-system"] = { x: LAYER_WIDTH * 3 + 100, y: 550, type: "service" };
    layout["entity-populator"] = { x: LAYER_WIDTH * 4 + 100, y: 550, type: "service" };
    layout["character-simulation"] = { x: LAYER_WIDTH * 5 + 100, y: 550, type: "service" };
    layout["enemy-generation"] = { x: LAYER_WIDTH * 6 + 100, y: 550, type: "service" };
    layout["item-generation"] = { x: LAYER_WIDTH * 7 + 100, y: 550, type: "service" };
    layout["economy-system"] = { x: LAYER_WIDTH * 8 + 100, y: 550, type: "service" };
    layout["inventory-system"] = { x: LAYER_WIDTH * 9 + 100, y: 550, type: "service" };

    // ROW 3: Feedback & Narration
    layout["world-narrator"] = { x: 100, y: 800, type: "service" };
    layout["narrator-service"] = { x: LAYER_WIDTH + 100, y: 800, type: "service" };
    layout["npc-roleplay"] = { x: LAYER_WIDTH * 2 + 100, y: 800, type: "service" };
    layout["combat-narrator"] = { x: LAYER_WIDTH * 3 + 100, y: 800, type: "service" };
    layout["engine-heartbeat"] = { x: LAYER_WIDTH * 4 + 100, y: 800, type: "service" };
    layout["system-validator"] = { x: LAYER_WIDTH * 5 + 100, y: 800, type: "service" };

    // ROW 4: Consumers
    Object.keys(EXTERNAL_CONSUMERS).forEach((id, i) => {
      layout[id] = { x: LAYER_WIDTH * 5 + 200, y: 1000 + i * 140, type: "consumer" };
    });

    if (relevantIds) {
        Object.keys(layout).forEach(id => {
            if (!relevantIds.has(id)) delete layout[id];
        });

        // Smart Focus: Center visible nodes vertically
        if (focusMode) {
            // Group by X coordinate (Layer)
            const layers: Record<number, string[]> = {};
            Object.entries(layout).forEach(([id, pos]) => {
                if (!layers[pos.x]) layers[pos.x] = [];
                layers[pos.x].push(id);
            });

            // Re-space vertically within each layer
            Object.values(layers).forEach(layerIds => {
                // Sort by original Y to maintain relative order
                layerIds.sort((a, b) => layout[a].y - layout[b].y);
                
                const totalHeight = layerIds.length * NODE_HEIGHT + (layerIds.length - 1) * VERTICAL_GAP;
                const startY = 350 - (totalHeight / 2); // Center around Y=350

                layerIds.forEach((id, index) => {
                    layout[id].y = startY + index * (NODE_HEIGHT + VERTICAL_GAP);
                });
            });
        }
    }
    return layout;
  }, [relevantIds, focusMode]);

  // 3. Effects (Using nodeLayout)
  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => setNow(Date.now()), 50);
    return () => clearInterval(interval);
  }, [isRunning]);

  const centerOnRange = (ids?: Set<string>) => {
    const nodes = ids ? Array.from(ids).map(id => nodeLayout[id]).filter(Boolean) : Object.values(nodeLayout);
    if (nodes.length === 0) return;

    const minX = Math.min(...nodes.map(n => n.x));
    const maxX = Math.max(...nodes.map(n => n.x + NODE_WIDTH));
    const minY = Math.min(...nodes.map(n => n.y));
    const maxY = Math.max(...nodes.map(n => n.y + NODE_HEIGHT));

    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;

    const canvas = document.querySelector('section.h-\\[70vh\\]');
    if (!canvas) return;
    const { width, height } = canvas.getBoundingClientRect();

    setTransform({
      x: width / 2 - midX * 0.8,
      y: height / 2 - midY * 0.8,
      scale: 0.8
    });
  };

  useEffect(() => {
    const timer = setTimeout(() => centerOnRange(), 100);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (centerTrigger > 0) {
        const node = nodeLayout[selectedServiceId];
        if (node) {
            const canvas = document.querySelector('section.h-\\[70vh\\]');
            if (canvas) {
                const { width, height } = canvas.getBoundingClientRect();
                setTransform({
                    x: width / 2 - (node.x + NODE_WIDTH / 2) * transform.scale,
                    y: height / 2 - (node.y + NODE_HEIGHT / 2) * transform.scale,
                    scale: transform.scale
                });
            }
        }
    }
  }, [centerTrigger, nodeLayout, selectedServiceId]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const container = e.currentTarget.getBoundingClientRect();
    const mouseX = e.clientX - container.left;
    const mouseY = e.clientY - container.top;

    const delta = -e.deltaY * 0.0015;
    const newScale = Math.min(Math.max(transform.scale + delta, 0.1), 3);
    
    const scaleRatio = newScale / transform.scale;
    const newX = mouseX - (mouseX - transform.x) * scaleRatio;
    const newY = mouseY - (mouseY - transform.y) * scaleRatio;

    setTransform({ x: newX, y: newY, scale: newScale });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - transform.x, y: e.clientY - transform.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setTransform(prev => ({ ...prev, x: e.clientX - dragStart.x, y: e.clientY - dragStart.y }));
  };

  const handleMouseUp = () => setIsDragging(false);

  // 4. Links calculation
  const links = useMemo(() => {
    const connections: { from: string; to: string; label: AIDataKey; color: string }[] = [];
    Object.values(AI_SERVICE_REGISTRY).forEach((spec) => {
      spec.requires.forEach((req) => {
        if (req === "playerInput") {
          connections.push({ from: "Player Input", to: spec.id, label: req, color: DATA_TYPE_COLORS[req] });
        } else {
          const aiProvider = Object.values(AI_SERVICE_REGISTRY).find(s => s.provides.includes(req));
          if (aiProvider) connections.push({ from: aiProvider.id, to: spec.id, label: req, color: DATA_TYPE_COLORS[req] });
          
          const engineProvider = Object.values(ENGINE_SYSTEM_REGISTRY).find(s => s.provides.includes(req));
          if (engineProvider) connections.push({ from: engineProvider.id, to: spec.id, label: req, color: DATA_TYPE_COLORS[req] });

          Object.entries(STATIC_INPUTS).forEach(([name, keys]) => {
              if (keys.includes(req)) {
                  connections.push({ from: name, to: spec.id, label: req, color: DATA_TYPE_COLORS[req] });
              }
          });
        }
      });
    });

    Object.values(ENGINE_SYSTEM_REGISTRY).forEach((spec) => {
      spec.requires.forEach((req) => {
        const aiProvider = Object.values(AI_SERVICE_REGISTRY).find(s => s.provides.includes(req));
        if (aiProvider) connections.push({ from: aiProvider.id, to: spec.id, label: req, color: DATA_TYPE_COLORS[req] });
        
        const engineProvider = Object.values(ENGINE_SYSTEM_REGISTRY).find(s => s.provides.includes(req));
        if (engineProvider) connections.push({ from: engineProvider.id, to: spec.id, label: req, color: DATA_TYPE_COLORS[req] });

        Object.entries(STATIC_INPUTS).forEach(([name, keys]) => {
            if (keys.includes(req)) {
                connections.push({ from: name, to: spec.id, label: req, color: DATA_TYPE_COLORS[req] });
            }
        });
      });
    });

    Object.entries(EXTERNAL_CONSUMERS).forEach(([consumer, keys]) => {
      keys.forEach(key => {
        const provider = Object.values(AI_SERVICE_REGISTRY).find(s => s.provides.includes(key));
        if (provider) connections.push({ from: provider.id, to: consumer, label: key, color: DATA_TYPE_COLORS[key] });
      });
    });

    if (relevantIds) {
        return connections.filter(link => relevantIds.has(link.from) && relevantIds.has(link.to));
    }
    return connections;
  }, [relevantIds]);

  const getStep = (id: string) => executionSteps.find(s => s.serviceId === id);

  return (
    <div className="w-full h-full relative overflow-hidden select-none bg-slate-900/10 rounded-[2.5rem] border border-slate-800/40 shadow-inner">
      <div 
        className={cn("absolute inset-0 overflow-hidden p-8", isDragging ? "cursor-grabbing" : "cursor-grab")}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <div 
            className="absolute inset-0 transition-transform duration-75 ease-out origin-center"
            style={{ transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})` }}
        >
            <svg className="absolute inset-0 pointer-events-none" style={{ minWidth: 3000, minHeight: 2000 }}>
                <defs>
                    <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orientation="auto">
                        <polygon points="0 0, 10 3.5, 0 7" fill="#334155" />
                    </marker>
                </defs>

                {links.map((link, i) => {
                    const fromPos = nodeLayout[link.from];
                    const toPos = nodeLayout[link.to];
                    if (!fromPos || !toPos) return null;

                    const x1 = fromPos.x + NODE_WIDTH;
                    const y1 = fromPos.y + NODE_HEIGHT / 2;
                    const x2 = toPos.x;
                    const y2 = toPos.y + NODE_HEIGHT / 2;

                    const fromStep = getStep(link.from);
                    const isActive = fromStep?.status === "success" || fromStep?.status === "running";
                    const isHighlighted = hoveredNode === link.from || hoveredNode === link.to || hoveredLink === i;
                    
                    const cp1x = x1 + (x2 - x1) * 0.4;
                    const cp2x = x1 + (x2 - x1) * 0.6;
                    const pathData = `M ${x1} ${y1} C ${cp1x} ${y1}, ${cp2x} ${y2}, ${x2} ${y2}`;

                    return (
                        <g key={i} className="pointer-events-auto cursor-help" onMouseEnter={() => setHoveredLink(i)} onMouseLeave={() => setHoveredLink(null)}>
                            <path
                                d={pathData}
                                stroke={isActive ? link.color : "#1e293b"}
                                strokeWidth={isHighlighted ? 3 : isActive ? 2 : 1}
                                fill="none"
                                markerEnd="url(#arrowhead)"
                                className={cn("transition-all duration-300", isActive && "opacity-100", !isActive && "opacity-30", isHighlighted && "opacity-100")}
                            />
                            {isActive && fromStep?.status === "running" && (
                                <circle r="3" fill={link.color}><animateMotion path={pathData} dur="2s" repeatCount="indefinite" /></circle>
                            )}
                            {(isHighlighted || (isActive && fromStep?.status === "running")) && (
                                <g>
                                    <rect x={(x1 + x2) / 2 - 30} y={(y1 + y2) / 2 - 10} width="60" height="14" rx="4" fill="#020617" className="opacity-90" />
                                    <text x={(x1 + x2) / 2} y={(y1 + y2) / 2} textAnchor="middle" dominantBaseline="middle" className="text-[8px] fill-slate-300 font-mono tracking-tighter">
                                        {link.label}
                                    </text>
                                </g>
                            )}
                        </g>
                    );
                })}
            </svg>

            {Object.entries(nodeLayout).map(([id, pos]) => {
                const step = getStep(id);
                const isSelected = selectedServiceId === id;
                const status = step?.status || (pos.type === "input" ? "success" : "pending");
                const isTargetedByHover = hoveredLink !== null && (links[hoveredLink].from === id || links[hoveredLink].to === id);
                
                return (
                    <div
                        key={id}
                        onClick={() => onNodeClick?.(id as any, step)}
                        className={cn(
                            "absolute rounded-2xl border p-4 flex flex-col justify-between transition-all duration-500 backdrop-blur-xl group cursor-pointer",
                            pos.type === "service" ? "w-[220px] h-[110px]" : "w-[180px] h-[70px]",
                            pos.type === "static" && "border-slate-700/50 bg-slate-900/60 opacity-90",
                            isSelected ? "border-indigo-500/50 shadow-[0_0_30px_rgba(99,102,241,0.2)] z-30 scale-105" : "border-slate-800/50 bg-slate-900/40 z-10",
                            status === "running" && "border-amber-500/50 bg-amber-500/5",
                            status === "success" && "border-emerald-500/20 bg-emerald-500/5",
                            (hoveredNode === id || isTargetedByHover) && "border-slate-400/50 scale-105 z-50 shadow-xl ring-2 ring-slate-400/20"
                        )}
                        style={{ left: pos.x, top: pos.y }}
                        onMouseEnter={() => setHoveredNode(id)}
                        onMouseLeave={() => setHoveredNode(null)}
                    >
                        <div className="flex items-center justify-between">
                            <span className={cn("text-[11px] font-black uppercase tracking-widest truncate", isSelected ? "text-indigo-400" : "text-slate-400", status === "success" && "text-emerald-400")}>
                                {id.replace('-', ' ')}
                            </span>
                            {status === "running" ? (
                                <Zap className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                            ) : status === "success" ? (
                                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
                            ) : (
                                <div className="w-2.5 h-2.5 rounded-full bg-slate-800" />
                            )}
                        </div>
                        <div className="flex items-end justify-between mt-auto">
                            <div className="space-y-1">
                                {pos.type === "service" && (
                                    <>
                                        <div className="text-[10px] font-mono text-slate-500 flex items-center gap-1.5">
                                            <Terminal className="w-3 h-3 text-slate-600" />
                                            {
                                                (AI_SERVICE_REGISTRY[id as AIServiceId] || ENGINE_SYSTEM_REGISTRY[id as EngineSystemId])?.model || "Deterministic"
                                            }
                                        </div>
                                        <div className="flex flex-wrap gap-1 mt-1">
                                            {(
                                                (AI_SERVICE_REGISTRY[id as AIServiceId] || ENGINE_SYSTEM_REGISTRY[id as EngineSystemId])?.provides || []
                                            ).map(key => (
                                                <span key={key} style={{ backgroundColor: `${DATA_TYPE_COLORS[key]}20`, color: DATA_TYPE_COLORS[key] }} className="px-1.5 py-0.5 rounded text-[8px] font-mono border border-transparent opacity-80">
                                                    {key}
                                                </span>
                                            ))}
                                        </div>
                                    </>
                                )}
                                {status === "success" && step?.durationMs && (
                                    <div className="text-[10px] font-mono text-emerald-500/70 font-bold mt-1">{step.durationMs}ms</div>
                                )}
                                {status === "running" && step?.startTime && (
                                    <div className="text-[10px] font-mono text-amber-500 font-bold mt-1">{(now - step.startTime).toLocaleString()}ms</div>
                                )}
                            </div>
                            {isSelected && status === "pending" && !isRunning && (
                                <span className="text-[9px] font-bold text-indigo-500 bg-indigo-500/10 px-2 py-0.5 rounded-full border border-indigo-500/20">TARGET</span>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
      </div>
    </div>
  );
}
