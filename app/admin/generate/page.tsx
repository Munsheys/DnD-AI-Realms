"use client";

import React, { useState } from "react";
import { 
  WorldEntity, 
  ItemData, 
  NPCData, 
  PlayerData,
  CharacterStats,
  Race,
  Class,
  ItemRarity,
  BackgroundType,
  QuestData,
  SpellData
} from "@/lib/types/entity";
import { AIFlowVisualizer } from "@/app/components/debug/AIFlowVisualizer";
import { AIFlowStep } from "@/lib/types/aiTelemetry";

type TabType = "item" | "npc" | "enemy" | "location" | "quest" | "spell" | "effect" | "player";

const RACES: Race[] = ["human", "elf", "drow", "half-elf", "half-orc", "halfling", "dwarf", "gnome", "tiefling", "githyanki", "dragonborn"];
const CLASSES: Class[] = ["barbarian", "bard", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock", "wizard"];
const RARITIES: ItemRarity[] = ["common", "uncommon", "rare", "very rare", "legendary", "story"];
const BACKGROUNDS: BackgroundType[] = ["acolyte", "charlatan", "criminal", "entertainer", "folk hero", "guild artisan", "haunted one", "noble", "outlander", "sage", "soldier", "urchin"];

export default function AdminGeneratePage() {
  const [activeTab, setActiveTab] = useState<TabType>("item");
  const [generatedEntities, setGeneratedEntities] = useState<WorldEntity[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [debugInfo, setDebugInfo] = useState<{ model: string; tokens: number; durationMs: number; steps?: AIFlowStep[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Manual Context Options
  const [manualDescription, setManualDescription] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualTheme, setManualTheme] = useState("");
  
  // Type-specific options (simplified for context string generation)
  const [itemType, setItemType] = useState("weapon");
  const [statusLevel, setStatusLevel] = useState(1);

  const handleGenerate = async () => {
    setIsGenerating(true);

    setGeneratedEntities([]);
    setDebugInfo(null);
    setError(null);

    // 1. Build Context String from Options
    let context = `Name: ${manualName || "Random"}\nTheme: ${manualTheme || "Generic"}\nDescription: ${manualDescription || "None"}\n`;
    
    // Add specific details based on tab
    if (activeTab === "item") {
      context += `Item Type: ${itemType}\n`;
    } else if (activeTab === "npc" || activeTab === "enemy" || activeTab === "player") {
      context += `Level: ${statusLevel}\n`;
    } else if (activeTab === "spell") {
      context += `Level: ${statusLevel}\n`;
    }

    try {
      const response = await fetch("/api/entity/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: activeTab,
          context: context,
          level: statusLevel
        })
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || "Generation failed");
      }

      // We only expect one entity for now in the admin tool
      // We expect an array of entities (Entity + Potential Inventory)
      const entities = data.entities || [data.entity] || [];
      setGeneratedEntities(entities);
      setDebugInfo(data.debug);

    } catch (err: any) {
      console.error("Generation Error:", err);
      setError(err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-8">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">Deep Entity Creator (LLM)</h1>
            <p className="text-slate-400">Powered by Local LLM (Ollama). Context is king.</p>
          </div>
          <button
            onClick={() => {
              setGeneratedEntities([]);
              setDebugInfo(null);
              setError(null);
            }}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold transition-all border border-slate-700 flex items-center gap-2 group"
          >
            <svg className="w-4 h-4 group-hover:rotate-180 transition-transform duration-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Clear / Refresh
          </button>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Controls Panel */}
          <div className="space-y-6">
            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
              <div className="flex border-b border-slate-700 overflow-x-auto">
                {(["item", "enemy", "npc", "player", "location", "quest", "spell", "effect"] as const).map((tab) => (
                  <button 
                    key={tab}
                    onClick={() => {
                        setActiveTab(tab);
                        setGeneratedEntities([]);
                    }}
                    className={`whitespace-nowrap py-3 px-5 text-xs font-bold uppercase tracking-wider transition-colors ${activeTab === tab ? "bg-blue-600 text-white" : "hover:bg-slate-700 text-slate-400"}`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <div className="p-6 space-y-4">
                
                {/* Common Inputs */}
                <input value={manualName} onChange={(e) => setManualName(e.target.value)} className="input-field" placeholder="Name (Empty = AI Decides)" />
                <input value={manualTheme} onChange={(e) => setManualTheme(e.target.value)} className="input-field" placeholder="Theme / Visual Style" />
                
                {/* Tab Specifics */}
                {activeTab === "item" && (
                    <select value={itemType} onChange={(e) => setItemType(e.target.value)} className="input-field capitalize">
                        <option value="weapon">Weapon</option>
                        <option value="armor">Armor</option>
                        <option value="consumable">Consumable</option>
                        <option value="tool">Tool</option>
                        <option value="loot">Generic Loot</option>
                    </select>
                )}

                {(activeTab === "npc" || activeTab === "enemy" || activeTab === "player" || activeTab === "spell") && (
                     <div className="flex items-center space-x-2">
                        <label className="text-xs font-bold uppercase text-slate-500">Level</label>
                        <input type="number" min="1" max="20" value={statusLevel} onChange={(e) => setStatusLevel(parseInt(e.target.value) || 1)} className="input-field w-24 text-center" />
                     </div>
                )}

                {/* Description / Context */}
                <div>
                    <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">Context / Instructions</label>
                    <textarea 
                        value={manualDescription}
                        onChange={(e) => setManualDescription(e.target.value)}
                        className="input-field h-32 resize-none"
                        placeholder="Describe the entity or provide instructions for the AI..."
                    />
                </div>

                {error && (
                    <div className="p-3 bg-red-900/50 border border-red-700 rounded text-red-200 text-sm">
                        {error}
                    </div>
                )}

                <button 
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className={`w-full mt-4 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-6 rounded-lg shadow-lg shadow-blue-900/40 transition-all transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isGenerating ? "Consulting the Oracle..." : `Generate ${activeTab.toUpperCase()}`}
                </button>
              </div>
            </div>

            {/* Debug Info */}
            {debugInfo && (
                <div className="bg-slate-900 rounded p-4 border border-slate-800 text-xs font-mono text-slate-500 space-y-3">
                    <div className="flex justify-between">
                        <span>Model: {debugInfo.model}</span>
                        <span>Tokens: {debugInfo.tokens}</span>
                        <span>Time: {debugInfo.durationMs}ms</span>
                    </div>
                    
                     {debugInfo.steps && (
                        <div className="border-t border-slate-800 pt-3">
                            <div className="font-bold text-amber-400 mb-2 uppercase tracking-wider">Reasoning Trace</div>
                            <AIFlowVisualizer steps={debugInfo.steps} className="text-[10px]" />
                        </div>
                    )}
                </div>
            )}
          </div>

          <div className="bg-slate-950 rounded-xl border border-slate-700 overflow-hidden flex flex-col h-[700px]">
             <div className="p-4 bg-slate-900 border-b border-slate-800 font-mono text-xs text-slate-500 flex justify-between">
                <span>JSON Output ({generatedEntities.length} entities)</span>
             </div>
             <div className="p-6 flex-1 overflow-auto font-mono text-xs space-y-8">
              {generatedEntities.length > 0 ? (
                generatedEntities.map((entity, i) => (
                  <div key={entity.id} className="border-b border-slate-800 pb-8 last:border-0 last:pb-0">
                    <div className="mb-2 text-blue-400 font-bold flex justify-between">
                      <span>[{i+1}] {entity.name} <span className="text-slate-500 text-[10px] uppercase ml-2">{entity.type}</span></span>
                      <span className="text-slate-600 font-normal">{entity.id}</span>
                    </div>
                    <pre className="text-blue-300 whitespace-pre-wrap">{JSON.stringify(entity, null, 2)}</pre>
                  </div>
                ))
              ) : (
                <span className="text-slate-700 italic">Waiting for generation...</span>
              )}
            </div>
          </div>
        </div>
      </div>
       <style jsx>{`
        .input-field { @apply w-full bg-slate-900 border border-slate-700 rounded-md px-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-600; }
      `}</style>
    </div>
  );
}
