"use client";

import React, { useState } from "react";
import { AIFlowStep } from "@/lib/types/aiTelemetry";

interface AIFlowVisualizerProps {
  steps: AIFlowStep[];
  className?: string;
  emptyMessage?: string;
}

export function AIFlowVisualizer({ steps, className = "", emptyMessage = "No AI flow data available." }: AIFlowVisualizerProps) {
  const [expandedStep, setExpandedStep] = useState<number | null>(null);

  if (!steps || steps.length === 0) {
    return (
      <div className={`flex items-center justify-center p-8 text-slate-600 italic text-sm border border-slate-800 rounded bg-slate-900/50 ${className}`}>
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={`space-y-3 font-mono ${className}`}>
      {steps.map((step, i) => (
        <div key={i} className="border border-slate-700 rounded bg-slate-900 overflow-hidden">
          <div 
            className="p-3 cursor-pointer hover:bg-slate-800/50 transition-colors"
            onClick={() => setExpandedStep(expandedStep === i ? null : i)}
          >
            <div className="flex justify-between items-center mb-1">
              <span className="font-bold text-indigo-300 text-xs">
                {step.step ? `${step.step}. ` : ""}{step.name}
              </span>
              <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                step.status === "success" ? "bg-emerald-950 text-emerald-400 border border-emerald-900" : 
                step.status === "skipped" ? "bg-slate-800 text-slate-400 border border-slate-700" : 
                step.status === "running" ? "bg-indigo-950 text-indigo-400 border border-indigo-900 animate-pulse" :
                step.status === "idle" ? "bg-slate-900 text-slate-600 border border-slate-800" :
                "bg-red-950 text-red-400 border border-red-900"
              }`}>{step.status}</span>
            </div>
            
            {/* Telemetry Badges */}
            <div className="flex gap-2 text-[10px] text-slate-400 font-mono mt-1">
              {step.modelUsed && <span className="text-cyan-400 bg-cyan-950/30 px-1 rounded">🤖 {step.modelUsed}</span>}
              {step.tokensUsed !== undefined && <span className="bg-slate-800/50 px-1 rounded">🏷️ {step.tokensUsed}</span>}
              {step.durationMs !== undefined && <span className="bg-slate-800/50 px-1 rounded">⏱️ {step.durationMs}ms</span>}
            </div>
          </div>
          
          {/* Expanded Details */}
          {expandedStep === i && (
            <div className="p-3 border-t border-slate-700 bg-black/20 space-y-3 animate-in slide-in-from-top-2 duration-200">
              {step.decision && (
                <div>
                  <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider mb-1">Decision</div>
                  <div className="text-xs text-slate-300 bg-emerald-950/20 p-2 rounded border border-emerald-900/30">{step.decision}</div>
                </div>
              )}
              {step.reason && (
                <div>
                  <div className="text-[10px] text-amber-400 font-bold uppercase tracking-wider mb-1">Reasoning</div>
                  <div className="text-xs text-slate-300 bg-amber-950/20 p-2 rounded border border-amber-900/30 whitespace-pre-wrap">{step.reason}</div>
                </div>
              )}
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {step.input && (
                    <div>
                      <div className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider mb-1">Input</div>
                      <pre className="text-[10px] p-2 bg-black/40 rounded overflow-auto max-h-40 border border-slate-800 text-slate-400">{JSON.stringify(step.input, null, 2)}</pre>
                    </div>
                  )}
                  {step.output && (
                    <div>
                      <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider mb-1">Output</div>
                      <pre className="text-[10px] p-2 bg-black/40 rounded overflow-auto max-h-40 border border-slate-800 text-slate-400">{JSON.stringify(step.output, null, 2)}</pre>
                    </div>
                  )}
              </div>

              {step.error && (
                <div>
                  <div className="text-[10px] text-red-400 font-bold uppercase tracking-wider mb-1">Error</div>
                  <div className="text-xs text-red-300 bg-red-950/30 p-2 rounded border border-red-900/50">{step.error}</div>
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
