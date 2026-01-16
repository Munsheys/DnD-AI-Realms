"use client";

import { useState, useEffect } from "react";

export default function SceneGraphV2() {
  const [gameState, setGameState] = useState<any>(null);
  const [campaignId, setCampaignId] = useState("test-campaign");
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const [memories, setMemories] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // Fetch available campaigns
  useEffect(() => {
    const fetchCampaigns = async () => {
      try {
        const res = await fetch("/api/debug/campaigns");
        if (res.ok) {
          const data = await res.json();
          setCampaigns(data.campaigns);
          if (data.campaigns.length > 0 && campaignId === "test-campaign") {
            setCampaignId(data.campaigns[0].id);
          }
        }
      } catch (error) {
        console.error("Failed to fetch campaigns:", error);
      }
    };
    fetchCampaigns();
  }, []);


  useEffect(() => {
    fetchGameState();
    const interval = setInterval(fetchGameState, 5000);
    return () => clearInterval(interval);
  }, [campaignId]);

  const fetchGameState = async () => {
    try {
      const [stateRes, memRes] = await Promise.all([
        fetch(`/api/debug/state?campaignId=${campaignId}`),
        fetch(`/api/debug/memories?campaignId=${campaignId}`)
      ]);
      
      if (!stateRes.ok) throw new Error("Game not found or error fetching state.");
      const data = await stateRes.json();
      setGameState(data);
      setError(null);
      
      if (memRes.ok) {
        setMemories(await memRes.json());
      }
    } catch (e: any) {
      setError(e.message);
    }
  };

  const scenes = gameState ? Object.values(gameState.entities).filter((e: any) => e.type === "location") : [];
  const entities = gameState ? Object.values(gameState.entities) : [];
  const selectedEntity = selectedEntityId ? gameState?.entities[selectedEntityId] : null;
  const selectedScene = selectedSceneId ? gameState?.entities[selectedSceneId] : null;

  // Get entity origin
  const getEntityOrigin = (entity: any) => {
    if (entity.createdBy === "system") return "engine-created";
    if (entity.createdBy === "ai") return "AI-proposed";
    if (entity.data?.referenceId) return "reference-derived";
    return "unknown";
  };

  // Get memories related to an entity
  const getEntityMemories = (entityId: string) => {
    if (!memories) return [];
    return [...memories.active, ...memories.suppressed].filter((m: any) => 
      m.targetId === entityId || m.description?.includes(entityId)
    );
  };

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-100 font-mono p-4">
      <header className="flex justify-between items-center border-b border-slate-800 pb-2 mb-4">
        <h1 className="text-xl font-bold text-emerald-400">SCENE GRAPH & ENTITY INSPECTOR v2 [READ-ONLY]</h1>
        <div className="flex gap-4 text-xs items-center">
          {error && <span className="text-red-500 mr-4 font-bold">{error}</span>}
          <div className="flex items-center gap-2">
            <span>Campaign:</span>
            <select 
              value={campaignId} 
              onChange={e => setCampaignId(e.target.value)} 
              className="bg-slate-900 border border-slate-700 px-2 py-1"
            >
              {campaigns.length === 0 && <option value="test-campaign">test-campaign</option>}
              {campaigns.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id.substring(0, 8)}...) - Turn {c.turnCount}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <div className="flex flex-1 gap-4 overflow-hidden">
        {/* LEFT: Scene Graph */}
        <div className="flex-1 bg-slate-900 rounded border border-slate-800 p-4 overflow-auto">
          <h2 className="text-sm font-bold text-emerald-300 border-b border-slate-700 mb-4 pb-1">WORLD GRAPH</h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            {scenes.map((scene: any) => (
              <div 
                key={scene.id} 
                onClick={() => {
                  setSelectedSceneId(scene.id);
                  setSelectedEntityId(scene.id);
                }}
                className={`p-4 border cursor-pointer transition-colors ${
                  selectedSceneId === scene.id 
                    ? 'border-emerald-500 bg-emerald-900/20' 
                    : 'border-slate-700 bg-slate-800/40 hover:bg-slate-800/60'
                }`}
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
                {gameState.sceneLocks?.[scene.id]?.isLocked && (
                  <div className="mt-2 px-2 py-1 bg-red-900/30 border border-red-900/50 rounded text-[10px] text-red-400">
                    🔒 LOCKED (Queue: {gameState.sceneLocks[scene.id].queue?.length || 0})
                  </div>
                )}
              </div>
            ))}
          </div>
          {scenes.length === 0 && <div className="text-slate-500 text-center mt-20">No scenes found in this campaign state.</div>}
        </div>

        {/* RIGHT: Entity Inspector */}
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
                {/* Entity Header */}
                <div className="flex justify-between items-center text-xs border-b border-slate-800 pb-2">
                  <span className="font-bold text-indigo-400">{selectedEntity.name}</span>
                  <span className={`px-2 py-0.5 rounded text-[8px] uppercase ${
                    selectedEntity.status === 'active' 
                      ? 'bg-emerald-900/50 text-emerald-400' 
                      : 'bg-red-900/50 text-red-400'
                  }`}>
                    {selectedEntity.status}
                  </span>
                </div>

                {/* Entity Origin */}
                <div className="p-2 bg-indigo-900/20 border border-indigo-900/50 rounded">
                  <div className="font-bold text-indigo-300 mb-1">Origin</div>
                  <div className="text-slate-300">{getEntityOrigin(selectedEntity)}</div>
                  <div className="text-slate-500 mt-1">Created by: {selectedEntity.createdBy}</div>
                </div>

                {/* Scene Details (if location) */}
                {selectedEntity.type === "location" && (
                  <div className="p-2 bg-emerald-900/20 border border-emerald-900/50 rounded">
                    <div className="font-bold text-emerald-300 mb-1">Scene Details</div>
                    <div className="space-y-1">
                      <div>Danger Level: <span className="text-amber-400">{selectedEntity.data?.dangerLevel?.toFixed(2)}</span></div>
                      <div>Turn Counter: <span className="text-indigo-400">{selectedEntity.data?.turnCounter}</span></div>
                      <div>Goal: <span className="text-slate-300">{selectedEntity.data?.goal?.description}</span></div>
                      <div>Status: <span className={selectedEntity.data?.goal?.status === "ACTIVE" ? "text-emerald-400" : "text-slate-500"}>{selectedEntity.data?.goal?.status}</span></div>
                    </div>
                  </div>
                )}

                {/* Related Memories */}
                {memories && (
                  <div className="p-2 bg-cyan-900/20 border border-cyan-900/50 rounded">
                    <div className="font-bold text-cyan-300 mb-1">Related Memories</div>
                    {getEntityMemories(selectedEntity.id).length > 0 ? (
                      <div className="space-y-1 max-h-32 overflow-auto">
                        {getEntityMemories(selectedEntity.id).map((m: any, i: number) => (
                          <div key={i} className="p-1 bg-black/20 rounded">
                            <div className="font-bold">{m.name}</div>
                            <div className="text-slate-400">{m.scope} | {m.canon} | {m.active ? "active" : "suppressed"}</div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-slate-500">No memories reference this entity</div>
                    )}
                  </div>
                )}

                {/* Raw JSON */}
                <details>
                  <summary className="cursor-pointer text-slate-400 hover:text-slate-300">View Raw JSON</summary>
                  <pre className="mt-2 p-2 bg-black/40 rounded overflow-auto leading-relaxed text-[9px]">
                    {JSON.stringify(selectedEntity, null, 2)}
                  </pre>
                </details>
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
