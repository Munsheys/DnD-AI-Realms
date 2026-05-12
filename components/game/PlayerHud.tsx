"use client";

import { Character } from "@/lib/types/game";
import {
  Backpack,
  User,
  Sword,
  Shield,
  GripVertical,
  Sparkles,
  BarChart3,
  Coins,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { WorldEntity, ItemData, SpellData } from "@/lib/types/entity";

interface PlayerHudProps {
  character: Character;
  inventory: Array<WorldEntity & { data: ItemData }>;
  spells: Array<WorldEntity & { data: SpellData }>;
  onItemReference?: (name: string) => void;
}

type TabType = "inventory" | "equipment" | "spells" | "techniques";

export function PlayerHud({
  character,
  inventory,
  spells,
  onItemReference,
}: PlayerHudProps) {
  const [width, setWidth] = useState(400);
  const [isDragging, setIsDragging] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>("inventory");
  const dragStartX = useRef(0);
  const dragStartWidth = useRef(0);

  // Load saved width from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("playerHudWidth");
    if (saved) {
      setWidth(parseInt(saved, 10));
    }
  }, []);

  // Save width to localStorage
  useEffect(() => {
    localStorage.setItem("playerHudWidth", width.toString());
  }, [width]);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    dragStartX.current = e.clientX;
    dragStartWidth.current = width;
    e.preventDefault();
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;

      const delta = dragStartX.current - e.clientX;
      const newWidth = Math.max(
        320,
        Math.min(800, dragStartWidth.current + delta)
      );
      setWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging]);

  // Separate items by type
  const equippedItems = inventory.filter((item) => item.data.equipped);
  const allItems = inventory;

  return (
    <div
      className="border-l border-slate-800 bg-slate-950 flex flex-col shadow-2xl z-20 relative h-full"
      style={{ width: `${width}px` }}
    >
      {/* Drag Handle (Left side) */}
      <div
        className={cn(
          "absolute left-0 top-0 bottom-0 w-2 flex items-center justify-center cursor-ew-resize hover:bg-indigo-500/20 transition-colors group z-30",
          isDragging && "bg-indigo-500/30"
        )}
        onMouseDown={handleMouseDown}
      >
        <GripVertical
          className={cn(
            "w-4 h-8 text-slate-600 group-hover:text-indigo-400 transition-colors",
            isDragging && "text-indigo-400"
          )}
        />
      </div>

      {/* Header */}
      <div className="h-14 flex items-center justify-between px-6 bg-slate-900/80 border-b border-slate-800/50 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-1.5 rounded bg-slate-800 border border-slate-700">
            <User className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <span className="text-sm font-semibold text-indigo-300 block">
              {character.name}
            </span>
            <span className="text-xs text-slate-500">
              {character.race} {character.class}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Quick Stats - Reduced since full stats are visible now */}
          <div className="flex flex-col items-end gap-1 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">Lvl:</span>
              <span className="text-indigo-400 font-bold">3</span>
            </div>
          </div>
          <div className="h-6 w-px bg-slate-800" />
          <div className="flex flex-col items-end gap-0.5 text-xs">
            <div className="flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-yellow-500" />
              <span className="text-yellow-500 font-bold">
                {character.gold} GP
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Top Half: Tabs & Inventory */}
        <div className="flex-1 flex flex-col min-h-0 border-b border-slate-800">
          <div className="flex border-b border-slate-800 bg-slate-900/50 shrink-0">
            <button
              onClick={() => setActiveTab("inventory")}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 h-10 text-[10px] font-medium transition-all border-b-2 uppercase tracking-wide",
                activeTab === "inventory"
                  ? "bg-slate-800 border-indigo-500 text-indigo-300"
                  : "border-transparent text-slate-400 hover:text-slate-300 hover:bg-slate-800/50"
              )}
            >
              <Backpack className="w-3 h-3" />
              Inventory
            </button>
            <button
              onClick={() => setActiveTab("equipment")}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 h-10 text-[10px] font-medium transition-all border-b-2 uppercase tracking-wide",
                activeTab === "equipment"
                  ? "bg-slate-800 border-indigo-500 text-indigo-300"
                  : "border-transparent text-slate-400 hover:text-slate-300 hover:bg-slate-800/50"
              )}
            >
              <Shield className="w-3 h-3" />
              Equip
            </button>
            <button
              onClick={() => setActiveTab("spells")}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 h-10 text-[10px] font-medium transition-all border-b-2 uppercase tracking-wide",
                activeTab === "spells"
                  ? "bg-slate-800 border-indigo-500 text-indigo-300"
                  : "border-transparent text-slate-400 hover:text-slate-300 hover:bg-slate-800/50"
              )}
            >
              <Sparkles className="w-3 h-3" />
              Spells
            </button>
            <button
              onClick={() => setActiveTab("techniques")}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 h-10 text-[10px] font-medium transition-all border-b-2 uppercase tracking-wide",
                activeTab === "techniques"
                  ? "bg-slate-800 border-indigo-500 text-indigo-300"
                  : "border-transparent text-slate-400 hover:text-slate-300 hover:bg-slate-800/50"
              )}
            >
              <Sword className="w-3 h-3" />
              Techniques
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
            {/* Pass-through existing tab content logic manually below since we are restructuring */}
            {activeTab === "inventory" && (
              <div className="flex flex-col gap-2">
                {allItems.map((item) => (
                  <div
                    key={item.id}
                    onDoubleClick={() => onItemReference?.(item.name)}
                    className="group flex flex-row items-center justify-between p-2 bg-slate-900/50 border border-slate-800 rounded hover:border-indigo-500/50 hover:bg-slate-900 transition-all cursor-pointer select-none"
                  >
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-200 font-medium truncate">
                          {item.name}
                        </span>
                        {(item.data.itemType === "consumable" ||
                          item.data.charges !== undefined) && (
                          <span className="text-[10px] text-amber-400 font-mono">
                            x{item.data.charges || 1}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-600 uppercase tracking-tight">
                          {item.data.itemType}
                        </span>
                        {(item.data as any).properties?.damage && (
                          <span className="text-xs font-bold text-rose-400">
                            {(item.data as any).properties.damage}
                          </span>
                        )}
                      </div>
                    </div>

                    {item.data.equipped && (
                      <span className="text-[10px] text-emerald-400 bg-emerald-950/30 border border-emerald-900/30 px-1.5 py-0.5 rounded ml-2">
                        Equipped
                      </span>
                    )}
                  </div>
                ))}
                {allItems.length === 0 && (
                  <div className="text-center py-12">
                    <Backpack className="w-8 h-8 text-slate-700 mx-auto mb-2" />
                    <p className="text-slate-500 text-xs">Empty</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === "equipment" && (
              <div className="grid grid-cols-2 auto-rows-fr gap-2 h-full">
                {[
                  "Main Hand",
                  "Off Hand",
                  "Helmet",
                  "Armor",
                  "Gloves",
                  "Boots",
                  "Amulet",
                  "Ring 1",
                  "Ring 2",
                  "Cape",
                ].map((slotLabel) => {
                  const slotKeywords: Record<string, string[]> = {
                    "Main Hand": [
                      "sword",
                      "axe",
                      "mace",
                      "dagger",
                      "bow",
                      "staff",
                      "weapon",
                      "blade",
                    ],
                    "Off Hand": ["shield", "dagger", "orb", "tome"],
                    Helmet: ["helm", "hat", "cap", "hood"],
                    Armor: [
                      "armor",
                      "plate",
                      "mail",
                      "chest",
                      "shirt",
                      "robe",
                      "tunic",
                    ],
                    Gloves: ["gloves", "gauntlets"],
                    Boots: ["boots", "shoes", "greaves"],
                    Amulet: ["amulet", "necklace", "pendant"],
                    "Ring 1": ["ring"],
                    "Ring 2": ["ring"],
                    Cape: ["cape", "cloak"],
                  };

                  // Find items that match keywords
                  const candidates = equippedItems.filter((item) => {
                    const keywords = slotKeywords[slotLabel] || [];
                    const isMatch = keywords.some((k) =>
                      item.name.toLowerCase().includes(k)
                    );
                    if (!isMatch) return false;

                    // Specific Exclusions
                    if (
                      slotLabel === "Main Hand" &&
                      item.name.toLowerCase().includes("shield")
                    )
                      return false;
                    return true;
                  });

                  // Select item (handle duplicates/slots)
                  let equipped: (typeof equippedItems)[number] | undefined =
                    candidates[0];

                  if (slotLabel === "Off Hand") {
                    // Try to find something NOT used in Main Hand if possible (assuming Main Hand logic runs same way)
                    // Idea: Filter out the specific item ID used in Main Hand?
                    // We can't easily see Main Hand choice here without calculating it.
                    // Hack: If multiple candidates, checks if one is already 'logical' main hand?
                    const mainHandCandidates = equippedItems.filter(
                      (i) =>
                        ["sword", "axe", "mace", "dagger", "bow"].some((k) =>
                          i.name.toLowerCase().includes(k)
                        ) && !i.name.toLowerCase().includes("shield")
                    );
                    const likelyMainHand = mainHandCandidates[0];

                    if (
                      likelyMainHand &&
                      candidates.includes(likelyMainHand) &&
                      candidates.length > 1
                    ) {
                      equipped = candidates[1];
                    } else if (
                      likelyMainHand &&
                      candidates.length === 1 &&
                      candidates[0] === likelyMainHand
                    ) {
                      equipped = undefined;
                    }
                  }

                  // Ring Logic similar to before
                  if (slotLabel === "Ring 2") {
                    const rings = equippedItems.filter((i) =>
                      i.name.toLowerCase().includes("ring")
                    );
                    if (rings.length > 1) equipped = rings[1];
                    else equipped = undefined;
                  } else if (slotLabel === "Ring 1") {
                    const rings = equippedItems.filter((i) =>
                      i.name.toLowerCase().includes("ring")
                    );
                    if (rings.length > 0) equipped = rings[0];
                  }

                  const isFilled = !!equipped;

                  return (
                    <div
                      key={slotLabel}
                      onDoubleClick={() =>
                        isFilled && equipped && onItemReference?.(equipped.name)
                      }
                      className={cn(
                        "relative p-2 rounded border transition-all min-h-[52px] flex flex-col select-none cursor-pointer hover:bg-slate-800/50",
                        isFilled
                          ? "bg-indigo-950/20 border-indigo-500/30 items-start justify-center text-left"
                          : "bg-slate-900/30 border-slate-800 border-dashed opacity-70 items-center justify-center text-center"
                      )}
                    >
                      {/* Slot Label (Static for filled, Centered for empty) */}
                      {!isFilled && (
                        <span className="text-[9px] text-slate-600 uppercase tracking-widest font-bold">
                          {slotLabel}
                        </span>
                      )}

                      {/* Content if Filled */}
                      {isFilled && equipped && (
                        <div className="w-full flex flex-col gap-0.5">
                          <span className="text-[10px] text-indigo-300 uppercase opacity-70 leading-none">
                            {slotLabel}
                          </span>
                          <span className="text-xs font-medium text-slate-200 leading-tight truncate w-full">
                            {equipped.name}
                          </span>
                          <div className="flex items-center gap-2">
                            {(equipped.data as any).properties?.armorClass && (
                              <span className="text-[10px] text-blue-400">
                                +{(equipped.data as any).properties.armorClass} AC
                              </span>
                            )}
                            {(equipped.data as any).properties?.damage && (
                              <span className="text-[10px] text-rose-400 font-bold">
                                {(equipped.data as any).properties.damage}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === "spells" && (
              <div className="flex flex-col gap-2">
                {spells.map((spell) => (
                  <div
                    key={spell.id}
                    className="group flex flex-col p-2 bg-slate-900/50 border border-slate-800 rounded hover:border-indigo-500/50 hover:bg-slate-900 transition-all cursor-pointer select-none"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-indigo-300 font-medium">
                        {spell.name}
                      </span>
                      <span className="text-[10px] text-slate-500 uppercase">
                        Lvl {spell.data.level}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-[10px] text-slate-600">
                        {spell.data.school}
                      </span>
                      {spell.data.damage && (
                        <span className="text-[10px] text-rose-400">
                          {spell.data.damage}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {spells.length === 0 && (
                  <div className="flex flex-col items-center justify-center h-full text-center py-6">
                    <Sparkles className="w-8 h-8 text-slate-700 mb-2" />
                    <p className="text-slate-400 text-xs font-medium">
                      No spells learned
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeTab === "techniques" && (
              <div className="flex flex-col gap-2">
                {(character as any).learnedActionIds?.map((actionId: string) => (
                  <div
                    key={actionId}
                    className="group flex flex-col p-3 bg-slate-900/50 border border-slate-800 rounded-xl hover:border-rose-500/50 hover:bg-slate-900 transition-all cursor-pointer select-none relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 p-1 opacity-20 group-hover:opacity-100 transition-opacity">
                        <Sword className="w-3 h-3 text-rose-400" />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-rose-300 font-bold uppercase tracking-tight">
                        {actionId.replace('discovered-', '').replace(/-/g, ' ')}
                      </span>
                      <span className="text-[9px] text-slate-500 uppercase font-black">
                        MANEUVER
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1 italic line-clamp-1">
                      Learned from Discovery
                    </p>
                  </div>
                ))}
                {(!(character as any).learnedActionIds || (character as any).learnedActionIds.length === 0) && (
                  <div className="flex flex-col items-center justify-center h-full text-center py-12">
                    <Sword className="w-8 h-8 text-slate-700 mb-2 opacity-50" />
                    <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">
                      No Discovery Techniques
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Half: Persistent Stats */}
        <div className="h-[35%] shrink-0 bg-slate-950 p-3 border-t border-indigo-500/10 shadow-[0_-10px_40px_rgba(0,0,0,0.5)] z-10 flex flex-col">
          <div className="flex items-center justify-between mb-3 shrink-0">
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-widest flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-indigo-400" />
              Character Sheet
            </h3>
            {/* Combat Stats Row */}
            <div className="flex gap-4">
              <div className="flex flex-col items-center">
                <span className="text-[10px] text-slate-500 uppercase font-bold">
                  HP
                </span>
                <span className="text-lg font-bold text-rose-400">
                  {character.hp}
                  <span className="text-sm text-slate-600">
                    /{character.maxHp}
                  </span>
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[10px] text-slate-500 uppercase font-bold">
                  AC
                </span>
                <span className="text-lg font-bold text-blue-400">15</span>
              </div>
            </div>
          </div>

          <div className="flex-1 flex flex-col h-full">
            <div className="grid grid-cols-3 gap-2 h-full">
              {Object.entries(character.stats).map(([stat, val]) => {
                const modifier = Math.floor((val - 10) / 2);
                return (
                  <div
                    key={stat}
                    className="bg-slate-900 border border-slate-800 rounded p-3 flex flex-col items-center justify-center"
                  >
                    <div className="text-xs text-slate-500 uppercase font-bold mb-2">
                      {stat}
                    </div>
                    <div className="text-2xl font-bold text-slate-200 leading-none mb-1">
                      {val}
                    </div>
                    <div
                      className={cn(
                        "text-sm font-bold",
                        modifier > 0
                          ? "text-emerald-400"
                          : modifier < 0
                          ? "text-rose-400"
                          : "text-slate-500"
                      )}
                    >
                      {modifier >= 0 ? "+" : ""}
                      {modifier}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
