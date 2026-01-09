"use client";

import { useState, useEffect } from "react";

export default function SceneGraph() {
  const [gameState, setGameState] = useState<any>(null);
  const [campaignId, setCampaignId] = useState("test-campaign");
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchGameState();
    const interval = setInterval(fetchGameState, 5000);
    return () => clearInterval(interval);
  }, [campaignId]);

  const fetchGameState = async () => {
    try {
      const response = await fetch(`/api/debug/state?campaignId=${campaignId}`);
      if (!response.ok) throw new Error("Game not found or error fetching state.");
      const data = await response.json();
      setGameState(data);
      setError(null);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const scenes = gameState ? Object.values(gameState.entities).filter((e: any) => e.type === "location") : [];
  const entities = gameState ? Object.values(gameState.entities) : [];
  const selectedEntity = selectedEntityId ? gameState?.entities[selectedEntityId] : null;

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-100 font-mono p-4">
       <header className="flex justify-between items-center border-b border-slate-800 pb-2 mb-4">
        <h1 className="text-xl font-bold text-emerald-400">SCENE GRAPH & ENTITY INSPECTOR [READ-ONLY]</h1>
        <div className="flex gap-4 text-xs">
          {error && <span className="text-red-500 mr-4 font-bold">{error}</span>}
          <span>Campaign ID: <input value={campaignId} onChange={e => setCampaignId(e.target.value)} className="bg-slate-900 border border-slate-700 px-1" /></span>
        </div>
      </header>

      <div className="flex flex-1 gap-4 overflow-hidden">
        {/* Left: Scene Graph */}
        <div className="flex-1 bg-slate-900 rounded border border-slate-800 p-4 overflow-auto">
          <h2 className="text-sm font-bold text-emerald-300 border-b border-slate-700 mb-4 pb-1">WORLD GRAPH</h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
             {scenes.map((scene: any) => (
                <div 
                  key={scene.id} 
                  onClick={() => setSelectedEntityId(scene.id)}
                  className={`p-4 border cursor-pointer transition-colors ${selectedEntityId === scene.id ? 'border-emerald-500 bg-emerald-900/20' : 'border-slate-700 bg-slate-800/40 hover:bg-slate-800/60'}`}
                >
                  <div className="text-xs font-bold text-indigo-400 truncate">{scene.name}</div>
                  <div className="text-[10px] text-slate-400 mt-1">ID: {scene.id}</div>
                  <div className="text-[10px] text-slate-500">
                    Turns: {scene.data?.turnCounter} | 
                    Danger: {scene.data?.dangerLevel?.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-emerald-500 mt-2 truncate">
                    Edges: [{scene.data?.connectedLocationIds?.join(", ")}]
                  </div>
                </div>
             ))}
          </div>
          {scenes.length === 0 && <div className="text-slate-500 text-center mt-20">No scenes found in this campaign state.</div>}
        </div>

        {/* Right: Entity Inspector */}
        <div className="w-1/3 flex flex-col bg-slate-900 rounded border border-slate-800 p-4 overflow-hidden">
          <h2 className="text-sm font-bold text-emerald-300 border-b border-slate-700 mb-4 pb-1">ENTITY INSPECTOR</h2>
          
          <div className="mb-4">
            <label className="text-[10px] text-slate-500 uppercase">Select Entity:</label>
            <select 
              className="w-full bg-slate-950 border border-slate-700 text-xs p-1 mt-1"
              value={selectedEntityId || ""}
              onChange={e => setSelectedEntityId(e.target.value)}
            >
              <option value="">-- Choose an Entity --</option>
              {entities.map((e: any) => (
                <option key={e.id} value={e.id}>{e.name} ({e.type})</option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-auto text-[10px]">
            {selectedEntity ? (
              <div className="space-y-4">
                <div className="flex justify-between items-center text-xs border-b border-slate-800 pb-2">
                  <span className="font-bold text-indigo-400">{selectedEntity.name}</span>
                  <span className={`px-2 py-0.5 rounded text-[8px] uppercase ${selectedEntity.status === 'active' ? 'bg-emerald-900/50 text-emerald-400' : 'bg-red-900/50 text-red-400'}`}>
                    {selectedEntity.status}
                  </span>
                </div>
                <pre className="p-2 bg-black/40 rounded overflow-auto leading-relaxed">
                  {JSON.stringify(selectedEntity, null, 2)}
                </pre>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-slate-600 italic">
                Select an entity to view its raw engine state.
              </div>
            )}
          </div>
          
          <div className="mt-4 pt-4 border-t border-slate-800 text-[10px] text-amber-500/70 uppercase tracking-widest text-center">
            Critical Invariant: Read-Only Access
          </div>
        </div>
      </div>
    </div>
  );
}
