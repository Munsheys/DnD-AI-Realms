"use client";

import React, { useState, useEffect } from "react";
import { EngineAIConfig } from "@/lib/types/engineConfig";
import { subscribeToEngineConfig } from "@/lib/db/engineConfig";

export default function EntityTypesReferencePage() {
  const [config, setConfig] = useState<EngineAIConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedEntity, setExpandedEntity] = useState<string | null>("NPC");

  const fetchConfig = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/engine-config");
      const json = await res.json();
      if (json.success) {
        setConfig(json.data);
      } else {
        setError(json.error);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchConfig();

    // Subscribe to real-time changes
    const unsubscribe = subscribeToEngineConfig((newConfig) => {
      setConfig(newConfig);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (isLoading && !config) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.5)]"></div>
          <p className="text-indigo-400 font-medium animate-pulse">Loading Entity Types...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 p-8 font-sans selection:bg-indigo-500/30">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-12 gap-6">
          <div>
            <h1 className="text-5xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 via-cyan-400 to-emerald-400 bg-[length:200%_auto] animate-gradient-x">
              Entity Types Reference
            </h1>
            <p className="text-slate-400 mt-3 text-lg font-medium">
              Read-only view of all entity types and their field configurations.
            </p>
          </div>
          <button
            onClick={fetchConfig}
            className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-2xl font-bold transition-all border border-slate-700 flex items-center gap-2 group"
          >
            <svg className={`w-4 h-4 ${isLoading ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh Data
          </button>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-5 rounded-2xl mb-8 flex items-center gap-4 animate-in fade-in slide-in-from-top-4">
            <svg className="w-6 h-6 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span className="font-medium">{error}</span>
          </div>
        )}

        <div className="space-y-4">
          {config && Object.values(config.configs).sort((a,b) => a.entityType.localeCompare(b.entityType)).map((entityConfig) => {
            const isExpanded = expandedEntity === entityConfig.entityType;
            return (
              <div 
                key={entityConfig.entityType} 
                className={`group border transition-all duration-500 rounded-3xl overflow-hidden ${
                  isExpanded 
                    ? "bg-slate-900/60 border-slate-700 shadow-2xl shadow-emerald-500/10" 
                    : "bg-slate-900/20 border-slate-800 hover:border-slate-700/50"
                }`}
              >
                <button 
                  onClick={() => setExpandedEntity(isExpanded ? null : entityConfig.entityType)}
                  className="w-full p-6 flex items-center justify-between text-left group-hover:bg-slate-800/10 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-500 ${
                      isExpanded ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 rotate-3" : "bg-slate-800 text-slate-400 group-hover:bg-slate-700"
                    }`}>
                      <span className="font-bold text-lg">{entityConfig.entityType[0]}</span>
                    </div>
                    <div>
                      <h2 className={`text-2xl font-bold transition-colors ${isExpanded ? "text-white" : "text-slate-300"}`}>
                        {entityConfig.entityType}
                      </h2>
                      <p className="text-slate-500 text-sm font-medium">
                        {entityConfig.fields.length} fields defined
                      </p>
                    </div>
                  </div>
                  <div className={`p-2 rounded-xl transition-all duration-500 ${isExpanded ? "bg-slate-800 text-emerald-400 rotate-180" : "text-slate-600"}`}>
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </button>
                
                <div className={`transition-all duration-500 ease-in-out overflow-hidden ${isExpanded ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"}`}>
                  <div className="px-6 pb-8">
                    <div className="bg-slate-950/40 rounded-2xl border border-slate-800/50 overflow-hidden">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-900/40 text-slate-500 text-xs uppercase tracking-[0.2em]">
                            <th className="px-6 py-4 font-bold">Field Name</th>
                            <th className="px-6 py-4 font-bold">Source</th>
                            <th className="px-6 py-4 font-bold">AI Authority</th>
                            <th className="px-6 py-4 font-bold">Description</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/30">
                          {entityConfig.fields.map((field) => (
                            <tr key={field.fieldName} className="hover:bg-emerald-500/5 transition-colors group/row">
                              <td className="px-6 py-4 font-mono text-sm">
                                <span className="bg-slate-800/50 text-cyan-400 px-3 py-1 rounded-md border border-slate-700/50 group-hover/row:border-cyan-500/30 transition-colors">
                                  {field.fieldName}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                <span className={`flex items-center gap-2.5 px-4 py-2 rounded-xl text-xs font-bold w-fit ${
                                  field.source === "engine" 
                                    ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20" 
                                    : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                }`}>
                                  <div className={`w-2.5 h-2.5 rounded-full ${
                                    field.source === "engine" ? "bg-indigo-400" : "bg-amber-400"
                                  }`}></div>
                                  <span className="tracking-widest capitalize">{field.source}</span>
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                {field.source === "ai" && field.aiAuthority ? (
                                  <span className="px-3 py-1.5 bg-slate-800/50 text-slate-300 rounded-lg border border-slate-700/50 text-xs font-medium">
                                    {field.aiAuthority.replace(/_/g, ' ')}
                                  </span>
                                ) : (
                                  <span className="text-slate-500 italic text-sm">N/A</span>
                                )}
                              </td>
                              <td className="px-6 py-4 text-slate-400 text-sm font-medium italic group-hover/row:text-slate-300 transition-colors">
                                {field.description}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-16 p-8 bg-gradient-to-br from-emerald-500/10 to-transparent border border-emerald-500/20 rounded-3xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 blur-[100px] -mr-32 -mt-32 rounded-full"></div>
          <div className="flex items-start gap-6 relative z-10">
            <div className="p-4 bg-emerald-500/20 rounded-2xl border border-emerald-500/20 shadow-inner">
              <svg className="w-8 h-8 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </div>
            <div>
              <h3 className="text-xl font-bold text-white mb-2">Reference Documentation</h3>
              <p className="text-slate-400 text-lg leading-relaxed max-w-2xl">
                This page provides a comprehensive reference of all entity types in the system. 
                To modify these configurations, visit the <span className="text-emerald-400 font-bold">Engine Authority Hub</span>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
