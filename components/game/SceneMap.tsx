"use client";

import { useRef, useEffect, useState } from "react";
import { WorldEntity, isLocationEntity, LocationData } from "@/lib/types/entity";
import { cn } from "@/lib/utils";
import { Map as MapIcon, Crosshair } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SceneMapProps {
  entities: Record<string, WorldEntity>;
  currentLocationId: string;
  onNodeClick?: (nodeId: string) => void;
  showAll?: boolean;
  centerKey?: number;
  visitedScenes?: Set<string>;
  traveledConnections?: Set<string>;
}

export function SceneMap({ 
  entities, 
  currentLocationId, 
  onNodeClick,
  showAll = true,
  centerKey = 0,
  visitedScenes,
  traveledConnections
}: SceneMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hasCentered = useRef(false);
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [dimensions] = useState({ width: 5000, height: 5000 });
  const [isDragging, setIsDragging] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [autoTrack, setAutoTrack] = useState(true);
  const [startX, setStartX] = useState(0);
  const [startY, setStartY] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [scrollTop, setScrollTop] = useState(0);

  const handleZoom = (delta: number) => {
    setZoom((prev) => Math.min(2, Math.max(0.2, prev + delta)));
  };

  const resetZoom = () => setZoom(1);

  const currentLocation = currentLocationId ? entities[currentLocationId] : null;
  const connectedIds = (currentLocation && isLocationEntity(currentLocation)) ? currentLocation.data.connectedLocationIds : [];
  
  // Filtering logic for Fog of War
  const locations = Object.values(entities)
    .filter(isLocationEntity)
    .filter(loc => {
      if (showAll) return true;
      
      // If visitedScenes is provided (simulation mode), use it
      if (visitedScenes) {
        // Show if visited (explored or current)
        if (visitedScenes.has(loc.id) || loc.id === currentLocationId) return true;
        
        // Show if connected to any visited scene (unexplored but visible)
        return Array.from(visitedScenes).some(visitedId => {
          const visitedEntity = entities[visitedId];
          if (visitedEntity && isLocationEntity(visitedEntity)) {
            return visitedEntity.data.connectedLocationIds.includes(loc.id);
          }
          return false;
        });
      }
      
      // Otherwise use the original logic (for in-game fog of war)
      return loc.id === currentLocationId || connectedIds.includes(loc.id) || loc.data.isDiscovered;
    });

  // Track container size (only for ref, no longer resizing canvas)
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver(() => {
      // Just to trigger a re-center if autoTrack is on
      if (autoTrack) centerOnCurrent();
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [autoTrack]);

  useEffect(() => {
    // Spatial positioning now comes from the engine (graphGenerator)
    const newPositions: Record<string, { x: number; y: number }> = {};
    
    locations.forEach(loc => {
      newPositions[loc.id] = {
        x: loc.data.x,
        y: loc.data.y
      };
    });

    setPositions(newPositions);
  }, [entities, locations.length]);

  const centerOnCurrent = () => {
    if (!containerRef.current || !positions[currentLocationId]) return;
    const pos = positions[currentLocationId];
    const container = containerRef.current;
    
    container.scrollTo({
      left: pos.x - container.clientWidth / 2,
      top: pos.y - container.clientHeight / 2,
      behavior: "smooth",
    });
  };

  // Initial center and auto-tracking
  useEffect(() => {
    if (Object.keys(positions).length > 0) {
      if (centerKey > 0) setAutoTrack(true);
      
      if (autoTrack || !hasCentered.current) {
        centerOnCurrent();
        hasCentered.current = true;
      }
    }
  }, [positions, currentLocationId, autoTrack, centerKey]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!containerRef.current) return;
    setIsDragging(true);
    // When user starts dragging, disable auto-tracking
    if (autoTrack) setAutoTrack(false);

    // Use screen-relative coordinates for drag delta calculation
    setStartX(e.pageX - containerRef.current.offsetLeft);
    setStartY(e.pageY - containerRef.current.offsetTop);
    setScrollLeft(containerRef.current.scrollLeft);
    setScrollTop(containerRef.current.scrollTop);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !containerRef.current) return;
    e.preventDefault();
    const x = e.pageX - containerRef.current.offsetLeft;
    const y = e.pageY - containerRef.current.offsetTop;
    const walkX = (x - startX);
    const walkY = (y - startY);
    containerRef.current.scrollLeft = scrollLeft - walkX;
    containerRef.current.scrollTop = scrollTop - walkY;
  };

  // Filtering logic moved above layout useEffect

  return (
    <div className="flex flex-col bg-slate-900/50 h-full w-full select-none min-h-0">
      <div className="px-3 py-1.5 border-b border-slate-800 flex items-center justify-between bg-slate-950/80 backdrop-blur-md absolute top-0 left-0 right-0 z-20 h-11 lg:h-12">
        <div className="flex items-center gap-4 lg:gap-6">
          <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5 shrink-0">
            <MapIcon className="w-3 h-3 text-indigo-400" /> <span className="hidden sm:inline">Campaign Realm</span>
          </h3>

          <div className="h-4 w-px bg-slate-800" />

          <div className="flex items-center gap-4">
              <div className="flex flex-col">
                  <span className="text-[7px] text-slate-500 font-bold uppercase tracking-tighter shrink-0">Nodes</span>
                  <span className="text-[10px] font-mono text-slate-200">{Object.keys(entities).length}</span>
              </div>
              <div className="flex flex-col">
                  <span className="text-[7px] text-slate-500 font-bold uppercase tracking-tighter shrink-0">Branches</span>
                  <span className="text-[10px] font-mono text-slate-200">{Object.values(entities).filter((e) => isLocationEntity(e) && e.data.sceneType === "BRANCH").length}</span>
              </div>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          {/* Zoom Controls (Now in Header) */}
          <div className="bg-slate-900/50 border border-slate-800 rounded flex flex-row p-0.5 items-center">
            <Button
              variant="ghost"
              size="icon"
              className="h-5 w-5 text-slate-500 hover:text-white"
              onClick={() => handleZoom(-0.1)}
              title="Zoom Out"
            >
              <span className="text-xs font-bold font-mono">−</span>
            </Button>
            <div className="w-px h-2 bg-slate-800 mx-1" />
            <span className="text-[8px] text-slate-500 font-bold min-w-[24px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <div className="w-px h-2 bg-slate-800 mx-1" />
            <Button
              variant="ghost"
              size="icon"
              className="h-5 w-5 text-slate-500 hover:text-white"
              onClick={() => handleZoom(0.1)}
              title="Zoom In"
            >
              <span className="text-xs font-bold font-mono">+</span>
            </Button>
          </div>

          <div className="w-px h-4 bg-slate-800" />

          <Button 
            variant="ghost" 
            size="icon" 
            className={cn(
               "h-6 w-6 transition-all duration-300",
               autoTrack 
                 ? "text-indigo-400 bg-indigo-500/10 hover:bg-indigo-500/20" 
                 : "text-slate-500 hover:text-indigo-400 hover:bg-slate-800"
            )}
            onClick={() => {
              if (!autoTrack) {
                centerOnCurrent();
                setAutoTrack(true);
              } else {
                setAutoTrack(false);
              }
            }}
            title={autoTrack ? "Disable Auto-Track" : "Enable Auto-Track"}
          >
            <Crosshair className={cn("w-3.5 h-3.5", autoTrack && "animate-pulse")} />
          </Button>
        </div>
      </div>

      
      <div 
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseLeave={handleMouseLeave}
        onMouseUp={handleMouseUp}
        onMouseMove={handleMouseMove}
        className={cn(
          "flex-1 overflow-hidden relative cursor-grab active:cursor-grabbing pt-11 lg:pt-12 h-full",
          isDragging && "cursor-grabbing"
        )}
      >
        <div 
          className="relative transition-transform duration-200 ease-out origin-center"
          style={{ 
            transform: `scale(${zoom})`,
            width: dimensions.width,
            height: dimensions.height,
            minWidth: '100%',
            minHeight: '100%'
          }}
        >
          {/* Edges */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            {locations.map((loc) => {
              const start = positions[loc.id];
              if (!start || !loc.data) return null;
              
              // Determine if start node is explored
              const isStartExplored = visitedScenes 
                ? (visitedScenes.has(loc.id) || loc.id === currentLocationId)
                : (loc.data.isDiscovered || loc.id === currentLocationId);

              return (loc.data.connectedLocationIds || []).map((targetId) => {
                // Prevent duplicate lines: only draw if source ID < target ID
                if (loc.id >= targetId) return null;

                const end = positions[targetId];
                if (!end) return null;
                
                const targetNode = entities[targetId];
                
                // Determine if target node is explored
                const isTargetExplored = visitedScenes
                  ? (visitedScenes.has(targetId) || targetId === currentLocationId)
                  : (targetNode && isLocationEntity(targetNode) && targetNode.data && (targetNode.data.isDiscovered || targetId === currentLocationId));
                
                // Check if connection has been traveled
                const connectionKey = [loc.id, targetId].sort().join('->');
                const isTraveled = traveledConnections?.has(connectionKey) || false;
                
                // Determine if this is a connection from the current node
                const isConnectedToCurrent = (loc.id === currentLocationId || targetId === currentLocationId);
                
                // Determine connection state
                const isUnrevealed = !isStartExplored && !isTargetExplored;
                
                // In fog of war mode with visitedScenes, hide unrevealed connections
                if (visitedScenes && isUnrevealed) return null;

                // Visual styling based on state
                let strokeColor: string;
                let strokeOpacity: string;
                let strokeWidth: string;
                let strokeDasharray: string;
                
                if (isConnectedToCurrent) {
                  // Connected to current node - Amber glow to match current node
                  strokeColor = "#f59e0b";
                  strokeOpacity = "0.8";
                  strokeWidth = "2";
                  strokeDasharray = "0";
                } else if (isTraveled) {
                  // Traveled path (but not connected to current) - white
                  strokeColor = "#ffffff";
                  strokeOpacity = "0.8";
                  strokeWidth = "1.5";
                  strokeDasharray = "0";
                } else {
                  // Revealed but not connected or traveled - More visible than before
                  strokeColor = "#64748b";
                  strokeOpacity = "0.4";
                  strokeWidth = "1.2";
                  strokeDasharray = "4 3";
                }

                return (
                  <line
                    key={`${loc.id}-${targetId}`}
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke={strokeColor}
                    strokeOpacity={strokeOpacity}
                    strokeWidth={strokeWidth}
                    strokeDasharray={strokeDasharray}
                    style={{
                      filter: isConnectedToCurrent ? 'drop-shadow(0 0 4px rgba(245, 158, 11, 0.6))' : 'none'
                    }}
                    className="transition-all duration-500"
                  />
                );
              });
            })}
          </svg>

          {/* Nodes */}
          {locations.map((loc) => {
            const pos = positions[loc.id];
            if (!pos) return null;
            
            // Determine node state
            const isCurrent = loc.id === currentLocationId;
            const isExplored = visitedScenes?.has(loc.id) || (!visitedScenes && loc.data.isDiscovered);
            const isUnexplored = !isCurrent && !isExplored && visitedScenes && 
              Array.from(visitedScenes).some(visitedId => {
                const visitedEntity = entities[visitedId];
                return visitedEntity && isLocationEntity(visitedEntity) &&
                  visitedEntity.data.connectedLocationIds.includes(loc.id);
              });
            
            // For non-fog-of-war mode
            const isConnected = connectedIds.includes(loc.id);
            
            // Determine visual style based on state
            let nodeStyle = "";
            let clickable = false;
            
            if (isCurrent) {
              nodeStyle = "bg-yellow-500 border-yellow-300 shadow-[0_0_15px_rgba(234,179,8,1)] scale-125 z-10";
              clickable = false;
            } else if (isExplored) {
              nodeStyle = "bg-emerald-600 border-emerald-400 hover:scale-110 cursor-pointer shadow-[0_0_10px_rgba(16,185,129,0.3)]";
              clickable = true;
            } else if (isUnexplored) {
              nodeStyle = "bg-slate-600 border-slate-400 opacity-80 hover:opacity-100 hover:scale-110 cursor-pointer";
              clickable = true;
            } else if (!visitedScenes) {
              // Non-simulation mode styling
              nodeStyle = isConnected
                ? "bg-emerald-600 border-emerald-400 hover:scale-110 cursor-pointer"
                : "bg-slate-800 border-slate-600 opacity-40";
              clickable = isConnected;
            }
            
            return (
              <div
                key={loc.id}
                onClick={() => clickable && onNodeClick?.(loc.id)}
                className={cn(
                  "absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 transition-all duration-500 group",
                  nodeStyle
                )}
                style={{ left: pos.x, top: pos.y }}
                title={loc.name}
              >
                {/* Hover label */}
                <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                  <div className="bg-slate-900 border border-slate-700 px-2 py-1 rounded text-[10px] text-slate-200 shadow-lg">
                    {loc.name}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
