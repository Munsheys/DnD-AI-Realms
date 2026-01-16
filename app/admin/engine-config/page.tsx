"use client";

import React, { useState, useEffect } from "react";
import { EngineAIConfig, GenerationSource, AIAuthority } from "@/lib/types/engineConfig";
import { subscribeToEngineConfig } from "@/lib/db/engineConfig";

export default function EngineConfigPage() {
  const [config, setConfig] = useState<EngineAIConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [expandedEntity, setExpandedEntity] = useState<string | null>("NPC");
  const [expandedFields, setExpandedFields] = useState<Record<string, boolean>>({});
  const [newEntityName, setNewEntityName] = useState('');
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldSource, setNewFieldSource] = useState<GenerationSource>('engine');
  const [newFieldAuthority, setNewFieldAuthority] = useState<AIAuthority>('FULL_AUTHORITY');
  const [newFieldIsEntity, setNewFieldIsEntity] = useState(false);
  const [newLinkedEntityType, setNewLinkedEntityType] = useState('');
  const [newGenStrategy, setNewGenStrategy] = useState<'set' | 'custom_distribution'>('set');
  const [newDistribution, setNewDistribution] = useState<Record<string, number>>({});
  const [newDistribKey, setNewDistribKey] = useState('');
  const [newDistribValue, setNewDistribValue] = useState('');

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

  const handleToggle = (entityType: string, fieldName: string) => {
    if (!config) return;

    const newConfigs = { ...config.configs };
    const entityConfig = { ...newConfigs[entityType] };
    const fieldIndex = entityConfig.fields.findIndex(f => f.fieldName === fieldName);
    
    if (fieldIndex !== -1) {
      const fields = [...entityConfig.fields];
      fields[fieldIndex] = {
        ...fields[fieldIndex],
        source: fields[fieldIndex].source === "engine" ? "ai" : "engine"
      };
      entityConfig.fields = fields;
      newConfigs[entityType] = entityConfig;
      
      setConfig({
        ...config,
        configs: newConfigs
      });
    }
  };

  const handleSave = async () => {
    if (!config) return;
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/engine-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config)
      });
      const json = await res.json();
      if (json.success) {
        setMessage("Configuration updated successfully.");
        setTimeout(() => setMessage(null), 3000);
      } else {
        setError(json.error);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading && !config) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.5)]"></div>
          <p className="text-indigo-400 font-medium animate-pulse">Loading Engine Core...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 p-8 font-sans selection:bg-indigo-500/30">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-12 gap-6">
          <div>
            <h1 className="text-5xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 via-cyan-400 to-indigo-400 bg-[length:200%_auto] animate-gradient-x">
              Engine Authority Hub
            </h1>
            <p className="text-slate-400 mt-3 text-lg font-medium">
              Configure the mechanical vs narrative authority of the engine.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={fetchConfig}
              className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-2xl font-bold transition-all border border-slate-700 flex items-center gap-2"
            >
              <svg className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh
            </button>
            <button 
              onClick={handleSave}
              disabled={isLoading}
              className="group relative px-8 py-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-white rounded-2xl font-bold transition-all duration-300 shadow-xl shadow-indigo-500/20 active:scale-95 flex items-center gap-3 overflow-hidden border border-indigo-400/30"
            >
              <span className="relative z-10 flex items-center gap-2">
                {isLoading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                    Synchronizing...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5 group-hover:rotate-12 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                    </svg>
                    Apply Protocols
                  </>
                )}
              </span>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-5 rounded-2xl mb-8 flex items-center gap-4 animate-in fade-in slide-in-from-top-4">
            <svg className="w-6 h-6 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span className="font-medium">{error}</span>
          </div>
        )}

        {message && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-5 rounded-2xl mb-8 flex items-center gap-4 animate-in fade-in slide-in-from-top-4">
            <svg className="w-6 h-6 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span className="font-medium">{message}</span>
          </div>
        )}

        {/* Add New Entity Type */}
        <div className="mb-6 p-6 bg-slate-900/40 border border-slate-700/50 rounded-2xl">
          <h3 className="text-lg font-bold text-slate-200 mb-4">Add New Entity Type</h3>
          <div className="flex items-center gap-3">
            <input
              type="text"
              placeholder="Entity Type Name (e.g., VEHICLE)"
              value={newEntityName}
              onChange={(e) => setNewEntityName(e.target.value.toUpperCase())}
              className="flex-1 px-4 py-2 bg-slate-800 text-slate-200 rounded-lg border border-slate-700 focus:border-indigo-500 focus:outline-none transition-colors"
            />
            <button
              onClick={() => {
                if (!newEntityName.trim()) return;
                const updated = { ...config! };
                updated.configs[newEntityName] = {
                  entityType: newEntityName,
                  fields: [],
                };
                setConfig(updated);
                setNewEntityName('');
              }}
              disabled={!newEntityName.trim()}
              className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors"
            >
              Add Entity
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {config && Object.values(config.configs).sort((a,b) => a.entityType.localeCompare(b.entityType)).map((entityConfig) => {
            const isExpanded = expandedEntity === entityConfig.entityType;
            return (
              <div 
                key={entityConfig.entityType} 
                className={`group border transition-all duration-500 rounded-3xl overflow-hidden ${
                  isExpanded 
                    ? "bg-slate-900/60 border-slate-700 shadow-2xl shadow-indigo-500/10" 
                    : "bg-slate-900/20 border-slate-800 hover:border-slate-700/50"
                }`}
              >
                <div 
                  onClick={() => setExpandedEntity(isExpanded ? null : entityConfig.entityType)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedEntity(isExpanded ? null : entityConfig.entityType);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  className="w-full p-6 flex items-center justify-between text-left group-hover:bg-slate-800/10 transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-500 ${
                      isExpanded ? "bg-indigo-500 text-white shadow-lg shadow-indigo-500/30 rotate-3" : "bg-slate-800 text-slate-400 group-hover:bg-slate-700"
                    }`}>
                      <span className="font-bold text-lg">{entityConfig.entityType[0]}</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className={`text-2xl font-bold transition-colors ${isExpanded ? "text-white" : "text-slate-300"}`}>
                          {entityConfig.entityType}
                        </h2>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(`Delete entire entity type "${entityConfig.entityType}"?`)) {
                              const updatedConfigs = { ...config!.configs };
                              delete updatedConfigs[entityConfig.entityType];
                              setConfig({
                                ...config!,
                                configs: updatedConfigs
                              });
                              if (expandedEntity === entityConfig.entityType) setExpandedEntity(null);
                            }
                          }}
                          className="p-1.5 text-slate-600 hover:text-red-400 transition-colors rounded-md hover:bg-red-500/10"
                          title="Delete Entity Type"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                      <p className="text-slate-500 text-sm font-medium">
                        {entityConfig.fields.length} active parameters defined
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                          <label className="flex items-center cursor-pointer relative">
                            <input 
                              type="checkbox" 
                              checked={entityConfig.allowReferenceDB !== false} 
                              onChange={(e) => {
                                const updated = { ...config! };
                                updated.configs[entityConfig.entityType].allowReferenceDB = e.target.checked;
                                setConfig(updated);
                              }}
                              className="sr-only peer"
                            />
                            <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-indigo-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                            <span className="ml-2 text-xs font-bold text-slate-400 uppercase tracking-wider peer-checked:text-blue-400">
                              {entityConfig.allowReferenceDB !== false ? "Visible in Ref DB" : "Hidden from Ref DB"}
                            </span>
                          </label>
                      </div>
                    </div>
                  </div>
                  <div className={`p-2 rounded-xl transition-all duration-500 ${isExpanded ? "bg-slate-800 text-indigo-400 rotate-180" : "text-slate-600"}`}>
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
                
                <div className={`transition-all duration-500 ease-in-out overflow-hidden ${isExpanded ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"}`}>
                  <div className="px-6 pb-8">
                    {/* Add New Field */}
                    <div className="mb-4 p-4 bg-slate-800/30 border border-slate-700/30 rounded-xl">
                      <h4 className="text-sm font-bold text-slate-300 mb-3">Add New Field</h4>
                      <div className="flex items-center gap-2 flex-wrap">
                        <input
                          type="text"
                          placeholder="Field Name"
                          value={newFieldName}
                          onChange={(e) => setNewFieldName(e.target.value)}
                          className="px-3 py-1.5 bg-slate-800 text-slate-200 rounded-lg border border-slate-700 focus:border-indigo-500 focus:outline-none text-sm"
                        />
                        <select
                          value={newFieldSource}
                          onChange={(e) => setNewFieldSource(e.target.value as GenerationSource)}
                          className="px-3 py-1.5 bg-slate-800 text-slate-200 rounded-lg border border-slate-700 focus:border-indigo-500 focus:outline-none text-sm"
                        >
                          <option value="engine">Engine</option>
                          <option value="ai">AI</option>
                        </select>
                        {newFieldSource === 'ai' && (
                          <select
                            value={newFieldAuthority}
                            onChange={(e) => setNewFieldAuthority(e.target.value as AIAuthority)}
                            className="px-3 py-1.5 bg-slate-800 text-slate-200 rounded-lg border border-slate-700 focus:border-indigo-500 focus:outline-none text-sm"
                          >
                            <option value="SUGGEST_PLAYER">Suggest Player</option>
                            <option value="SUGGEST_ENGINE">Suggest Engine</option>
                            <option value="FULL_AUTHORITY">Full Authority</option>
                          </select>
                        )}
                        <button
                          onClick={() => setNewFieldIsEntity(!newFieldIsEntity)}
                          className={`px-3 py-1.5 rounded-lg border text-sm font-bold transition-colors flex items-center gap-2 ${
                            newFieldIsEntity 
                              ? "bg-indigo-500/20 border-indigo-500 text-indigo-400" 
                              : "bg-slate-800 border-slate-700 text-slate-500 hover:text-slate-400"
                          }`}
                        >
                          {newFieldIsEntity ? (
                            <>
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                              </svg>
                              Entity Parameter
                            </>
                          ) : (
                            <>
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                              </svg>
                              Standard Param
                            </>
                          )}
                        </button>
                        {newFieldIsEntity && (
                          <select
                            value={newLinkedEntityType}
                            onChange={(e) => setNewLinkedEntityType(e.target.value)}
                            className="px-3 py-1.5 bg-indigo-500/10 text-indigo-300 rounded-lg border border-indigo-500/30 focus:border-indigo-500 focus:outline-none text-sm font-bold"
                          >
                            <option value="">-- Link Entity Type --</option>
                            {config && Object.keys(config.configs).map(type => (
                              <option key={type} value={type}>{type}</option>
                            ))}
                          </select>
                        )}
                        
                        {newFieldSource === 'engine' && (
                          <div className="flex flex-col gap-2">
                            <select
                              value={newGenStrategy}
                              onChange={(e) => setNewGenStrategy(e.target.value as any)}
                              className="px-3 py-1.5 bg-slate-800 text-slate-200 rounded-lg border border-slate-700 focus:border-indigo-500 focus:outline-none text-sm w-full"
                            >
                              <option value="set">Strategy: Set (Fixed)</option>
                              <option value="custom_distribution">Strategy: Custom (Weighted)</option>
                            </select>

                            {newGenStrategy === 'custom_distribution' && (
                              <div className="flex flex-col gap-2 p-3 bg-slate-800/50 rounded-lg border border-slate-700/50 w-full animate-in fade-in slide-in-from-top-1">
                                <div className="flex items-center gap-2">
                                  <input 
                                    placeholder="Value Check (e.g. Common)" 
                                    value={newDistribKey} 
                                    onChange={e => setNewDistribKey(e.target.value)}
                                    className="flex-1 px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs text-slate-200 focus:border-indigo-500 outline-none"
                                  />
                                  <input 
                                    placeholder="%" 
                                    type="number"
                                    value={newDistribValue} 
                                    onChange={e => setNewDistribValue(e.target.value)}
                                    className="w-16 px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs text-slate-200 focus:border-indigo-500 outline-none"
                                  />
                                  <button
                                    onClick={() => {
                                      if(newDistribKey && newDistribValue) {
                                        setNewDistribution({...newDistribution, [newDistribKey]: Number(newDistribValue)});
                                        setNewDistribKey('');
                                        setNewDistribValue('');
                                      }
                                    }}
                                    className="px-3 py-1 bg-indigo-600 text-white text-xs font-bold rounded hover:bg-indigo-500 transition-colors"
                                  >
                                    Add
                                  </button>
                                </div>
                                {Object.keys(newDistribution).length > 0 && (
                                  <div className="flex flex-wrap gap-2 mt-1">
                                    {Object.entries(newDistribution).map(([k,v]) => (
                                      <span key={k} className="px-2 py-1 bg-indigo-500/20 text-indigo-300 text-[10px] font-bold rounded border border-indigo-500/30 flex items-center gap-1.5">
                                        {k}: <span className="text-white">{v}%</span>
                                        <button onClick={() => {
                                          const d = {...newDistribution};
                                          delete d[k];
                                          setNewDistribution(d);
                                        }} className="hover:text-red-400 hover:bg-red-500/20 rounded-full w-4 h-4 flex items-center justify-center transition-colors">×</button>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                        <button
                          onClick={() => {
                            if (!newFieldName.trim()) return;
                            const updated = { ...config! };
                            const target = updated.configs[entityConfig.entityType];
                            const newField: any = { 
                              fieldName: newFieldName.trim(), 
                              source: newFieldSource, 
                              description: '' 
                            };
                            if (newFieldSource === 'ai') {
                              newField.aiAuthority = newFieldAuthority;
                            }
                            if (newFieldIsEntity) {
                              newField.isEntity = true;
                              if (newLinkedEntityType) {
                                newField.linkedEntityType = newLinkedEntityType;
                              }
                            }

                            if (newGenStrategy === 'custom_distribution') {
                              newField.generationStrategy = 'custom_distribution';
                              newField.distribution = newDistribution;
                            } else {
                              newField.generationStrategy = 'set';
                            }

                            target.fields.push(newField);
                            setConfig(updated);
                            setNewFieldName('');
                            setNewFieldSource('engine');
                            setNewFieldAuthority('FULL_AUTHORITY');
                            setNewFieldIsEntity(false);
                            setNewLinkedEntityType('');
                            setNewGenStrategy('set');
                            setNewDistribution({});
                          }}
                          disabled={!newFieldName.trim()}
                          className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors text-sm"
                        >
                          Add Field
                        </button>
                      </div>
                    </div>
                    <div className="bg-slate-950/40 rounded-2xl border border-slate-800/50 overflow-hidden">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-900/40 text-slate-500 text-xs uppercase tracking-[0.2em]">
                            <th className="px-6 py-4 font-bold">Protocol Parameter</th>
                            <th className="px-6 py-4 font-bold text-center">Action Source</th>
                            <th className="px-6 py-4 font-bold text-center">Service Authority</th>
                            <th className="px-6 py-4 font-bold">Constraint Context</th>
                            <th className="px-6 py-4 font-bold text-center">Delete</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/30">
                          {entityConfig.fields.map((field) => (
                            <React.Fragment key={field.fieldName}>
                              <tr className="hover:bg-indigo-500/5 transition-colors group/row">
                              <td className="px-6 py-4 font-mono text-sm">
                                  <div className="flex flex-col gap-1">
                                    <span className="bg-slate-800/50 text-cyan-400 px-3 py-1 rounded-md border border-slate-700/50 group-hover/row:border-cyan-500/30 transition-colors w-max font-mono">
                                      {field.fieldName}
                                    </span>
                                    <div className="flex flex-wrap gap-1">
                                      {field.isEntity && (
                                        <span className="text-[10px] font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20 w-max uppercase tracking-wider flex items-center gap-1">
                                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                                          </svg>
                                          Entity
                                        </span>
                                      )}
                                      {field.generationStrategy === 'set' && (
                                        <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 w-max uppercase tracking-wider">
                                          Set
                                        </span>
                                      )}
                                      {field.generationStrategy === 'custom_distribution' && (
                                        <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 w-max uppercase tracking-wider flex items-center gap-1 relative group/dist">
                                          Custom
                                          <div className="hidden group-hover/dist:block absolute left-full ml-2 top-0 bg-slate-900 border border-slate-700 p-2 rounded shadow-xl z-50 w-48">
                                            <p className="text-slate-400 text-xs mb-1 border-b border-slate-700 pb-1">Probability Table</p>
                                            {field.distribution && Object.entries(field.distribution).map(([k,v]) => (
                                              <div key={k} className="flex justify-between text-xs text-slate-300">
                                                <span>{k}</span>
                                                <span className="font-mono text-amber-400">{v}%</span>
                                              </div>
                                            ))}
                                          </div>
                                        </span>
                                      )}
                                    </div>
                                    {field.isEntity && field.linkedEntityType && (
                                      <button
                                        onClick={() => setExpandedFields(prev => ({
                                          ...prev,
                                          [`${entityConfig.entityType}.${field.fieldName}`]: !prev[`${entityConfig.entityType}.${field.fieldName}`]
                                        }))}
                                        className="text-[10px] font-bold text-slate-400 hover:text-indigo-400 flex items-center gap-1 mt-1 transition-colors"
                                      >
                                        <svg className={`w-3 h-3 transition-transform ${expandedFields[`${entityConfig.entityType}.${field.fieldName}`] ? 'rotate-90' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                        </svg>
                                        {expandedFields[`${entityConfig.entityType}.${field.fieldName}`] ? 'Collapse Schema' : `Expand ${field.linkedEntityType}`}
                                      </button>
                                    )}
                                  </div>
                              </td>
                              <td className="px-6 py-4">
                                <button
                                  onClick={() => handleToggle(entityConfig.entityType, field.fieldName)}
                                  className={`flex items-center gap-2.5 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-500 scale-95 active:scale-90 ${
                                    field.source === "engine" 
                                      ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 hover:bg-indigo-500/20 hover:border-indigo-500/40 shadow-inner" 
                                      : "bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 hover:border-amber-500/40 shadow-inner"
                                  }`}
                                >
                                  <div className={`w-2.5 h-2.5 rounded-full relative ${
                                    field.source === "engine" ? "bg-indigo-400" : "bg-amber-400"
                                  }`}>
                                    <div className={`absolute inset-0 rounded-full animate-ping opacity-40 ${
                                      field.source === "engine" ? "bg-indigo-400" : "bg-amber-400"
                                    }`}></div>
                                  </div>
                                  <span className="tracking-widest capitalize">{field.source}</span>
                                </button>
                              </td>
                              <td className="px-6 py-4">
                                {field.source === "ai" ? (
                                  <select
                                    value={field.aiAuthority || 'FULL_AUTHORITY'}
                                    onChange={(e) => {
                                      const updated = { ...config! };
                                      const f = updated.configs[entityConfig.entityType].fields.find(f => f.fieldName === field.fieldName);
                                      if (f) f.aiAuthority = e.target.value as AIAuthority;
                                      setConfig(updated);
                                    }}
                                    className="px-3 py-1.5 bg-slate-700 text-slate-200 rounded-lg border border-slate-600 focus:border-amber-500 focus:outline-none text-xs font-medium"
                                  >
                                    <option value="SUGGEST_PLAYER">Suggest Player</option>
                                    <option value="SUGGEST_ENGINE">Suggest Engine</option>
                                    <option value="FULL_AUTHORITY">Full Authority</option>
                                  </select>
                                ) : (
                                  <span className="text-slate-400 font-mono text-xs font-bold bg-slate-800/50 px-2 py-1 rounded border border-slate-700/50">
                                    {field.generationStrategy === 'custom_distribution' ? 'WEIGHTED' : 'SET'}
                                  </span>
                                )}
                              </td>
                              <td className="px-6 py-4 text-slate-400 text-sm font-medium italic group-hover/row:text-slate-300 transition-colors">
                                {field.description}
                              </td>
                              <td className="px-6 py-4 text-center">
                                <button
                                  onClick={() => {
                                    if (confirm(`Remove field "${field.fieldName}"?`)) {
                                      const updatedConfigs = { ...config!.configs };
                                      const updatedEntity = { ...updatedConfigs[entityConfig.entityType] };
                                      updatedEntity.fields = updatedEntity.fields.filter(f => f.fieldName !== field.fieldName);
                                      updatedConfigs[entityConfig.entityType] = updatedEntity;
                                      
                                      setConfig({
                                        ...config!,
                                        configs: updatedConfigs
                                      });
                                    }
                                  }}
                                  className="p-2 text-slate-600 hover:text-red-400 transition-colors rounded-lg hover:bg-red-500/10"
                                  title="Remove Field"
                                >
                                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                </button>
                              </td>
                            </tr>
                            {expandedFields[`${entityConfig.entityType}.${field.fieldName}`] && field.linkedEntityType && config.configs[field.linkedEntityType] && (
                              <tr className="bg-slate-900/30">
                                <td colSpan={5} className="p-4 pl-12">
                                  <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 overflow-hidden">
                                    <div className="bg-indigo-500/10 px-4 py-2 border-b border-indigo-500/20 flex items-center justify-between">
                                      <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-2">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16m-7 6h7" />
                                        </svg>
                                        {field.linkedEntityType} Structure
                                      </span>
                                    </div>
                                    <table className="w-full text-left">
                                      <thead>
                                        <tr className="border-b border-indigo-500/10 text-[10px] uppercase tracking-tighter text-indigo-300/50">
                                          <th className="px-4 py-2">Field</th>
                                          <th className="px-4 py-2">Source</th>
                                          <th className="px-4 py-2">Authority</th>
                                          <th className="px-4 py-2">Description</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-indigo-500/10">
                                        {config.configs[field.linkedEntityType].fields.map(subField => (
                                          <tr key={subField.fieldName} className="hover:bg-indigo-500/5">
                                            <td className="px-4 py-2 text-xs font-mono text-indigo-200">
                                              <div className="flex flex-col gap-1">
                                                <span>{subField.fieldName}</span>
                                                <div className="flex gap-1">
                                                  {subField.isEntity && (
                                                    <span className="text-[8px] font-bold text-indigo-400 bg-indigo-500/10 px-1 py-0.5 rounded border border-indigo-500/20">
                                                      ENT {subField.linkedEntityType && `» ${subField.linkedEntityType}`}
                                                    </span>
                                                  )}
                                                  {subField.generationStrategy === 'custom_distribution' && (
                                                    <span className="text-[8px] font-bold text-amber-400 bg-amber-500/10 px-1 py-0.5 rounded border border-amber-500/20">CUSTOM</span>
                                                  )}
                                                </div>
                                              </div>
                                            </td>
                                            <td className="px-4 py-2 text-[10px] font-bold">
                                              <span className={subField.source === 'engine' ? 'text-indigo-400' : 'text-amber-400'}>
                                                {subField.source.toUpperCase()}
                                              </span>
                                            </td>
                                            <td className="px-4 py-2 text-[10px] text-slate-500">
                                              {subField.source === 'ai' ? (subField.aiAuthority || 'FULL_AUTHORITY') : '-'}
                                            </td>
                                            <td className="px-4 py-2 text-xs text-slate-400 italic">{subField.description || "-"}</td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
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

        <div className="mt-16 p-8 bg-gradient-to-br from-indigo-500/10 to-transparent border border-indigo-500/20 rounded-3xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 blur-[100px] -mr-32 -mt-32 rounded-full"></div>
          <div className="flex items-start gap-6 relative z-10">
            <div className="p-4 bg-indigo-500/20 rounded-2xl border border-indigo-500/20 shadow-inner">
              <svg className="w-8 h-8 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <div>
              <h3 className="text-xl font-bold text-white mb-2">Architectural Lock-In</h3>
              <p className="text-slate-400 text-lg leading-relaxed max-w-2xl">
                When a field is set to <span className="text-indigo-400 font-bold decoration-indigo-500/50 underline decoration-2 underline-offset-4">ENGINE</span>, the AI is physically detached from its generation. 
                The D&D Engine calculates values with mathematical precision before transmitting the data packet to the narrative services.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
