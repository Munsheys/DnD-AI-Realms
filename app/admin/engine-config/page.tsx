"use client";

import React, { useState, useEffect, useMemo } from "react";
import { EngineAIConfig, GenerationSource, AIAuthority, EntityGenConfig, FieldGenConfig, EntityNode } from "@/lib/types/engineConfig";
import { subscribeToEngineConfig } from "@/lib/db/engineConfig";
import { EntityCard } from "./EntityCard";
import { Cpu } from "lucide-react";
import { cn } from "@/lib/utils";

export default function EngineConfigPage() {
  const [config, setConfig] = useState<EngineAIConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Profile State
  const [profiles, setProfiles] = useState<{ id: string, lastUpdated: number }[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [newProfileName, setNewProfileName] = useState('');
  
  // UI State
  const [newRootEntityName, setNewRootEntityName] = useState('');

  // --- Data Fetching ---
  const fetchProfiles = async () => {
    try {
        const res = await fetch("/api/admin/engine-config/profiles");
        const json = await res.json();
        if (json.profiles) {
            setProfiles(json.profiles);
        }
    } catch (e) {
        console.error("Failed to fetch profiles", e);
    }
  };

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
    fetchProfiles();
    const unsubscribe = subscribeToEngineConfig((newConfig) => {
      setConfig(newConfig);
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // --- Profile Actions ---
  const handleLoadProfile = async () => {
    if (!selectedProfileId) return;
    if (!confirm(`Overwrite current unsaved changes with profile "${selectedProfileId}"?`)) return;
    
    setIsLoading(true);
    try {
        const res = await fetch(`/api/admin/engine-config/profiles?name=${selectedProfileId}`);
        const json = await res.json();
        if (json.profile) {
            setConfig(json.profile);
            setMessage(`Loaded profile: ${selectedProfileId}`);
            setTimeout(() => setMessage(null), 3000);
        } else {
            setError(json.error || "Profile not found");
        }
    } catch (err: any) {
        setError(err.message);
    } finally {
        setIsLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!newProfileName.trim() || !config) return;
    setIsLoading(true);
    try {
        const res = await fetch("/api/admin/engine-config/profiles", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: newProfileName, config })
        });
        const json = await res.json();
        if (json.success) {
            setMessage(`Saved profile: ${newProfileName}`);
            setNewProfileName('');
            fetchProfiles(); // Refresh list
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

  const handleDeleteProfile = async () => {
    if (!selectedProfileId) return;
    if (!confirm(`Delete profile "${selectedProfileId}" permanently?`)) return;
    
    setIsLoading(true);
    try {
        const res = await fetch(`/api/admin/engine-config/profiles?name=${selectedProfileId}`, { method: "DELETE" });
        const json = await res.json();
        if (json.success) {
            setMessage(`Deleted profile: ${selectedProfileId}`);
            setSelectedProfileId('');
            fetchProfiles(); // Refresh list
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

  // --- Tree Construction ---
  const entityTree = useMemo(() => {
    if (!config) return [];
    
    const nodes: Record<string, EntityNode> = {};
    
    // 1. Initialize nodes with children array
    Object.values(config.configs).forEach(c => {
      nodes[c.entityType] = { ...c, children: [] };
    });

    const rootNodes: EntityNode[] = [];

    // 2. Link children to parents
    Object.values(nodes).forEach(node => {
      if (node.inheritsFrom && nodes[node.inheritsFrom]) {
        nodes[node.inheritsFrom].children.push(node);
      } else {
        rootNodes.push(node);
      }
    });

    // 3. Sort roots by name check if "ITEM" or "CHARACTER" to put them first?
    const priority = ["ITEM", "CHARACTER", "LOCATION"];
    return rootNodes.sort((a, b) => {
        const pA = priority.indexOf(a.entityType);
        const pB = priority.indexOf(b.entityType);
        if (pA !== -1 && pB !== -1) return pA - pB;
        if (pA !== -1) return -1;
        if (pB !== -1) return 1;
        return a.entityType.localeCompare(b.entityType);
    });
  }, [config]);


  // --- Actions ---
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

  const handleCreateEntity = (name: string, parentType?: string) => {
    if (!name.trim() || !config) return;
    const cleanName = name.trim().toUpperCase().replace(/\s+/g, '_');
    
    if (config.configs[cleanName]) {
      setError(`Entity type ${cleanName} already exists.`);
      return;
    }

    const updated = { ...config };
    updated.configs = { ...config.configs }; // Shallow copy configs map

    updated.configs[cleanName] = {
      entityType: cleanName,
      inheritsFrom: parentType, // If parentType is set, it's a child
      fields: [],
      allowReferenceDB: true
    };
    setConfig(updated);
    setMessage(`Created ${cleanName}`);
    setTimeout(() => setMessage(null), 2000);
  };
  const handleDeleteEntity = (entityType: string) => {
    if (!config || !confirm(`Delete ${entityType} and ALL its children?`)) return;
    
    const updated = { ...config };
    updated.configs = { ...config.configs };

    const toDelete = [entityType];
    const findDescendants = (parent: string) => {
        Object.values(updated.configs).forEach(c => {
            if (c.inheritsFrom === parent) {
                toDelete.push(c.entityType);
                findDescendants(c.entityType);
            }
        });
    };
    findDescendants(entityType);

    toDelete.forEach(t => delete updated.configs[t]);
    setConfig(updated);
  };

  const handleUpdateEntity = (entityType: string, updates: Partial<EntityNode>) => {
    if (!config) return;
    const updated = { ...config };
    updated.configs = { ...config.configs };
    updated.configs[entityType] = { ...updated.configs[entityType], ...updates };
    setConfig(updated);
  };

  const handleAddField = (entityType: string, field: FieldGenConfig) => {
    if (!config) return;
    const updated = { ...config };
    updated.configs = { ...config.configs };
    updated.configs[entityType] = { ...updated.configs[entityType] };
    updated.configs[entityType].fields = [...updated.configs[entityType].fields, field];
    setConfig(updated);
  };

  const handleUpdateField = (entityType: string, fieldName: string, updates: Partial<FieldGenConfig>) => {
    if (!config) return;
    const updated = { ...config };
    updated.configs = { ...config.configs };
    updated.configs[entityType] = { ...updated.configs[entityType] };
    const fields = updated.configs[entityType].fields.map(f => 
        f.fieldName === fieldName ? { ...f, ...updates } : f
    );
    updated.configs[entityType].fields = fields;
    setConfig(updated);
  };

  const handleRemoveField = (entityType: string, fieldName: string) => {
    if (!config || !confirm(`Remove field ${fieldName}?`)) return;
    const updated = { ...config };
    updated.configs = { ...config.configs };
    updated.configs[entityType] = { ...updated.configs[entityType] };
    const fields = updated.configs[entityType].fields.filter(f => f.fieldName !== fieldName);
    updated.configs[entityType].fields = fields;
    setConfig(updated);
  };

  // --- Recursive Component ---
  // The EntityCard component definition will be provided externally or is assumed to be removed/refactored.
  // For the purpose of this edit, we are removing the old definition and updating its usage.


  if (isLoading && !config) {
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-indigo-400 animate-pulse font-mono">LOADING_ENGINE_CORE...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 p-8 font-sans">
      <div className="max-w-6xl mx-auto">
        
        {/* Profile Manager Toolbar */}
        <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4 mb-8 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
                <div className="flex flex-col gap-1">
                     <label className="text-xs font-bold text-slate-500 uppercase">Load Profile</label>
                     <div className="flex gap-2">
                        <select 
                            value={selectedProfileId} 
                            onChange={(e) => setSelectedProfileId(e.target.value)}
                            className="bg-slate-950 border border-slate-700 text-slate-300 text-sm rounded px-3 py-1.5 outline-none focus:border-indigo-500"
                        >
                            <option value="">-- Select Profile --</option>
                            {profiles.map(p => (
                                <option key={p.id} value={p.id}>{p.id} ({new Date(p.lastUpdated).toLocaleDateString()})</option>
                            ))}
                        </select>
                        <button 
                            onClick={handleLoadProfile}
                            disabled={!selectedProfileId}
                            className="px-3 py-1 bg-indigo-600/20 text-indigo-400 hover:bg-indigo-600/30 disabled:opacity-30 rounded border border-indigo-500/30 font-bold text-xs"
                        >
                            LOAD
                        </button>
                        {selectedProfileId && (
                             <button 
                                onClick={handleDeleteProfile}
                                className="px-3 py-1 bg-red-900/20 text-red-400 hover:bg-red-900/30 rounded border border-red-500/30 font-bold text-xs"
                            >
                                DELETE
                            </button>
                        )}
                     </div>
                </div>
            </div>

            <div className="h-8 w-px bg-slate-800 hidden sm:block"></div>

            <div className="flex items-center gap-4">
                <div className="flex flex-col gap-1">
                     <label className="text-xs font-bold text-slate-500 uppercase">Save Current State As</label>
                     <div className="flex gap-2">
                        <input 
                            value={newProfileName}
                            onChange={(e) => setNewProfileName(e.target.value)}
                            placeholder="Profile Name (e.g. v1_Backup)"
                            className="bg-slate-950 border border-slate-700 text-slate-300 text-sm rounded px-3 py-1.5 outline-none focus:border-emerald-500 w-48"
                        />
                        <button 
                            onClick={handleSaveProfile}
                            disabled={!newProfileName}
                            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs rounded transition-colors shadow-lg shadow-emerald-900/20"
                        >
                            SAVE PROFILE
                        </button>
                     </div>
                </div>
            </div>
        </div>

        {/* Top Header */}
        <div className="flex justify-between items-center mb-10">
            <div>
                <h1 className="text-4xl font-extrabold text-white tracking-tight leading-tight">
                    Engine Authority Hub
                </h1>
                <p className="text-slate-500 font-medium mt-1">
                    Configure generation protocols, entity inheritance, and authority levels.
                </p>
            </div>
            <div className="flex gap-4">
                <button 
                    onClick={async () => {
                      if (confirm("FORCE RESET PROTOCOLS? This will overwrite your current configuration with the v4.16.1 System Defaults. This requires a page reload after completion. Proceed?")) {
                        setIsLoading(true);
                        try {
                          const res = await fetch("/api/admin/engine-config?reset=true");
                          const json = await res.json();
                          if (json.success) {
                            setConfig(json.data);
                            setMessage("System Protocols Restored. Hierarchy Fixed.");
                            setTimeout(() => {
                                window.location.reload();
                            }, 1500);
                          }
                        } catch (err: any) {
                          setError(err.message);
                        } finally {
                          setIsLoading(false);
                        }
                      }
                    }}
                    className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-bold text-sm transition-colors border border-slate-700 flex items-center gap-2"
                >
                    <svg className="w-4 h-4 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Reset & Fix Hierarchy
                </button>
                <button 
                    onClick={handleSave}
                    className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-bold text-sm transition-colors shadow-lg shadow-indigo-500/20"
                >
                    Apply Protocols
                </button>
            </div>
        </div>
        
        {/* Messages */}
        {error && <div className="bg-red-900/20 border border-red-500/30 text-red-400 p-4 rounded-xl mb-6 text-sm font-bold">{error}</div>}
        {message && <div className="bg-emerald-900/20 border border-emerald-500/30 text-emerald-400 p-4 rounded-xl mb-6 text-sm font-bold">{message}</div>}

        {/* LLM API Provider Controls */}
        {config && (
            <div className="bg-slate-900 border border-slate-700/50 rounded-2xl p-6 mb-8 flex flex-wrap items-center justify-between gap-6 shadow-xl shadow-black/20">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-indigo-500/10 rounded-xl text-indigo-400">
                        <Cpu className="w-6 h-6" />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-white mb-0.5">LLM API Authorization</h3>
                        <p className="text-slate-500 text-sm">Control which LLM providers the engine is allowed to use.</p>
                    </div>
                </div>
                
                <div className="flex gap-4">
                    <div className="flex items-center gap-3 px-4 py-2 bg-slate-950/50 border border-slate-700/50 rounded-xl">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Ollama (Baseline)</span>
                        <div className="w-10 h-6 bg-indigo-600 rounded-full flex items-center px-1 opacity-50 cursor-not-allowed">
                            <div className="w-4 h-4 bg-white rounded-full translate-x-4"></div>
                        </div>
                    </div>

                    <label className="flex items-center gap-3 px-4 py-2 bg-slate-950 border border-slate-700 rounded-xl cursor-pointer hover:border-indigo-500/50 transition-colors">
                        <span className="text-xs font-bold text-slate-300 uppercase tracking-widest">Gemini (Optional)</span>
                        <div 
                            onClick={(e) => {
                                e.preventDefault();
                                const updated = { ...config };
                                updated.allowedProviders = { 
                                    ...config.allowedProviders, 
                                    gemini: !config.allowedProviders?.gemini 
                                };
                                setConfig(updated);
                            }}
                            className={cn(
                                "w-10 h-6 rounded-full flex items-center px-1 transition-colors",
                                config.allowedProviders?.gemini ? "bg-emerald-600" : "bg-slate-700"
                            )}
                        >
                            <div className={cn(
                                "w-4 h-4 bg-white rounded-full transition-transform",
                                config.allowedProviders?.gemini ? "translate-x-4" : "translate-x-0"
                            )}></div>
                        </div>
                    </label>
                </div>
            </div>
        )}

        {/* 0. Hierarchy Warning */}
        {(() => {
            const hasLegacyFlatEntities = config && config.configs['WEAPON'] && !config.configs['WEAPON'].inheritsFrom;
            if (hasLegacyFlatEntities) {
                return (
                    <div className="mb-8 p-6 bg-amber-900/20 border border-amber-500/30 rounded-2xl flex items-start gap-4 animate-pulse">
                        <div className="p-2 bg-amber-900/40 rounded-lg text-amber-500">
                             <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                             </svg>
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-amber-400 mb-1">Legacy Configuration Detected</h3>
                            <p className="text-amber-200/70 text-sm mb-3">
                                Your engine configuration is using the old flat structure (v4.15). The new Nested Hierarchy (ITEM &gt; WEAPON) requires a migration.
                            </p>
                            <button 
                                onClick={async () => {
                                    if (confirm("Migrate to Nested Hierarchy? This will reset your entity definitions to the latest v4.16 defaults.")) {
                                        const res = await fetch("/api/admin/engine-config?reset=true");
                                        if (res.ok) window.location.reload();
                                    }
                                }}
                                className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded shadow-lg shadow-amber-900/20 transition-colors"
                            >
                                Migrate to Nested Hierarchy
                            </button>
                        </div>
                    </div>
                );
            }
            return null;
        })()}

        {/* Create Root Entity */}
        <div className="mb-8 p-6 bg-slate-900/50 border border-slate-800 rounded-2xl flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-slate-800 border-2 border-slate-700 border-dashed flex items-center justify-center text-slate-500">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            </div>
            <div className="flex-1">
                <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wide mb-1">Define New Root Entity</h3>
                <div className="flex gap-2">
                    <input 
                        value={newRootEntityName}
                        onChange={e => setNewRootEntityName(e.target.value)}
                        placeholder="ENTITY_NAME (e.g. VEHICLE)"
                        className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-4 py-2 text-sm text-slate-200 focus:border-indigo-500 outline-none transition-colors"
                    />
                    <button 
                        onClick={() => { handleCreateEntity(newRootEntityName); setNewRootEntityName(''); }}
                        disabled={!newRootEntityName}
                        className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold rounded-lg text-sm transition-colors"
                    >
                        Create Entity
                    </button>
                </div>
            </div>
        </div>

        {/* Tree Render */}
        <div className="space-y-6">
            {entityTree.map(node => (
                <EntityCard 
                    key={node.entityType} 
                    node={node} 
                    onDeleteEntity={handleDeleteEntity}
                    onUpdateEntity={handleUpdateEntity}
                    onAddChildEntity={handleCreateEntity}
                    onAddField={handleAddField}
                    onUpdateField={handleUpdateField}
                    onRemoveField={handleRemoveField}
                />
            ))}
        </div>

      </div>
    </div>
  );
}
