"use client";

import { WorldEntity, LocationData } from "@/lib/types/entity";
import { GameState } from "@/lib/types/game";
import { cn } from "@/lib/utils";
import { Map, MapPin, Navigation, HelpCircle } from "lucide-react";

interface SceneGraphProps {
  state: GameState;
  onSelectScene?: (id: string) => void;
}

export function SceneGraph({ state, onSelectScene }: SceneGraphProps) {
  const currentSceneId = state.scene.location;
  
  // Filter for location entities
  const locations = Object.values(state.entities).filter(
    (e) => e.type === "location" && (e.data as LocationData).isDiscovered
  ) as (WorldEntity & { data: LocationData })[];

  // Group by depth for a simple layered vertical layout
  const layers: Record<number, typeof locations> = {};
  locations.forEach((loc) => {
    const depth = loc.data.pathDepth || 0;
    if (!layers[depth]) layers[depth] = [];
    layers[depth].push(loc);
  });

  const sortedDepths = Object.keys(layers)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div className="flex flex-col h-full bg-slate-950/40 border border-slate-800 rounded-lg overflow-hidden backdrop-blur-sm">
      <div className="p-3 border-b border-slate-800 bg-slate-900/50 flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-widest text-indigo-400 flex items-center gap-2">
          <Map className="w-4 h-4" /> World Map
        </h3>
        <Navigation className="w-3 h-3 text-slate-500" />
      </div>

      <div className="flex-1 overflow-auto p-6 flex flex-col items-center gap-12">
        {sortedDepths.map((depth) => (
          <div key={depth} className="flex flex-wrap justify-center gap-8 relative w-full">
            {layers[depth].map((loc) => {
              const isActive = loc.id === currentSceneId;
              const isMainPath = loc.data.sceneType === "MAIN_PATH";

              return (
                <button
                  key={loc.id}
                  onClick={() => onSelectScene?.(loc.id)}
                  className={cn(
                    "relative group flex flex-col items-center transition-all duration-300 transform hover:scale-110",
                    isActive ? "z-20 scale-125" : "z-10"
                  )}
                >
                  <div
                    className={cn(
                      "w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all shadow-lg",
                      isActive
                        ? "bg-indigo-600 border-indigo-300 shadow-indigo-500/50 animate-pulse"
                        : isMainPath
                        ? "bg-slate-800 border-slate-600 hover:border-indigo-500/50"
                        : "bg-slate-900 border-slate-700 hover:border-amber-500/50"
                    )}
                  >
                    {isActive ? (
                      <MapPin className="w-6 h-6 text-white" />
                    ) : isMainPath ? (
                      <Navigation className="w-5 h-5 text-slate-400" />
                    ) : (
                      <HelpCircle className="w-5 h-5 text-slate-500" />
                    )}
                  </div>
                  
                  {/* Tooltip-like label */}
                  <div className={cn(
                    "absolute -bottom-6 w-max max-w-[120px] text-[10px] font-bold uppercase tracking-tighter transition-all opacity-0 group-hover:opacity-100",
                    isActive ? "opacity-100 text-indigo-300" : "text-slate-500"
                  )}>
                    {loc.name}
                  </div>

                  {/* Render connections (simplified as CSS lines if possible or SVG) */}
                  {/* For simplicity in this layout, we'll assume a vertical flow is implied */}
                </button>
              );
            })}
          </div>
        ))}

        {sortedDepths.length === 0 && (
          <div className="text-center text-slate-600 text-xs italic mt-10">
            No locations discovered yet.
          </div>
        )}
      </div>

      <div className="p-3 bg-slate-900/30 border-t border-slate-800 flex justify-between items-center text-[10px] text-slate-500 font-mono">
        <span>NODES: {locations.length}</span>
        <span>PATH: {state.scene.location.split('-')[0]}</span>
      </div>
    </div>
  );
}
