"use client";

import { useState } from "react";
import { SceneMap } from "./SceneMap";
import { WorldEntity } from "@/lib/types/entity";
import { Button } from "@/components/ui/button";
import { ChevronUp, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface BottomMapPanelProps {
  entities: Record<string, WorldEntity>;
  currentLocationId: string;
  onTravel?: (nodeId: string) => void;
  showAll?: boolean;
}

export function BottomMapPanel({ 
  entities, 
  currentLocationId,
  onTravel,
  showAll = false 
}: BottomMapPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(true);
  const FIXED_HEIGHT = 280;

  return (
    <div
      className={cn(
        "absolute bottom-0 left-0 right-0 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 transition-all duration-300 z-50 flex flex-col shadow-[0_-10px_50px_rgba(0,0,0,0.8)]",
        isCollapsed ? "h-10" : ""
      )}
      style={{ height: isCollapsed ? "40px" : `${FIXED_HEIGHT}px` }}
    >
      {/* Header / Collapse Toggle */}
      <div className="h-10 border-b border-slate-900 bg-slate-950 flex items-center justify-between px-4 shrink-0 overflow-hidden">
        <div className="flex items-center gap-4">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-400">
                Tactical Map Overview
            </span>
            <div className="h-4 w-px bg-slate-800" />
            <span className="text-[10px] text-slate-500 font-medium tracking-wide">
                CURRENT LOCATION BOLDED • CONNECTED NODES HIGHLIGHTED
            </span>
        </div>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="h-7 w-7 p-0 text-slate-400 hover:text-white transition-colors"
        >
          {isCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </Button>
      </div>

      {/* Map Content */}
      <div className={cn(
        "flex-1 relative overflow-hidden transition-opacity duration-300",
        isCollapsed ? "opacity-0 pointer-events-none" : "opacity-100"
      )}>
        <SceneMap 
          entities={entities} 
          currentLocationId={currentLocationId} 
          onNodeClick={onTravel}
          showAll={showAll}
        />
      </div>
    </div>
  );
}
