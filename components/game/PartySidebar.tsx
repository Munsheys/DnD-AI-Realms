"use client";

import { Character, DiceRoll } from "@/lib/types/game";
import {
  Heart,
  Shield,
  Zap,
  Skull,
  Crown,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Coins,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface PartySidebarProps {
  characters: Character[];
  activeCharacterId: string;
  currentTurnId?: string;
  lastRoll?: DiceRoll | null;
}

export function PartySidebar({
  characters,
  activeCharacterId,
  currentTurnId,
  lastRoll,
}: PartySidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showLastRoll, setShowLastRoll] = useState(false);

  useEffect(() => {
    if (lastRoll) {
      setShowLastRoll(true);
      const timer = setTimeout(() => setShowLastRoll(false), 8000);
      return () => clearTimeout(timer);
    }
  }, [lastRoll]);

  return (
    <div
      className={cn(
        "bg-slate-950 border-r border-slate-800 flex flex-col h-full transition-all duration-300",
        isCollapsed ? "w-16" : "w-64"
      )}
    >
      {/* Header */}
      <div className="p-4 border-b border-slate-900 flex items-center justify-between">
        {!isCollapsed && (
          <h2 className="text-slate-400 text-xs font-bold uppercase tracking-wider">
            Party Members
          </h2>
        )}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-1 hover:bg-slate-800 rounded transition-colors ml-auto"
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isCollapsed ? (
            <ChevronRight className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronLeft className="w-4 h-4 text-slate-400" />
          )}
        </button>
      </div>

      {/* Character List */}
      <div className="flex-1 p-2 space-y-2 overflow-y-auto scrollbar-hide">
        {characters.map((char) => {
          const isMe = char.id === activeCharacterId;
          const isMyTurn = char.id === currentTurnId;
          const hpPercent = Math.max(
            0,
            Math.min(100, (char.hp / char.maxHp) * 100)
          );

          if (isCollapsed) {
            // Collapsed view: Avatar only with HP overlay
            return (
              <TooltipProvider key={char.id}>
                <Tooltip delayDuration={200}>
                  <TooltipTrigger asChild>
                    <div
                      className={cn(
                        "group relative rounded-lg border transition-all duration-200 cursor-pointer",
                        isMyTurn
                          ? "bg-indigo-950/30 border-indigo-500/50 shadow-[0_0_15px_rgba(99,102,241,0.15)]"
                          : "bg-slate-900/50 border-slate-800 hover:border-slate-700"
                      )}
                    >
                      {/* Turn Indicator */}
                      {isMyTurn && (
                        <div className="absolute -left-0.5 top-1/2 -translate-y-1/2 w-1 h-8 bg-indigo-500 rounded-r-full" />
                      )}

                      {/* Avatar */}
                      <div className="relative p-2">
                        <div className="h-10 w-10 rounded bg-slate-800 flex items-center justify-center border border-slate-700 relative overflow-hidden">
                          <span className="text-lg font-bold text-slate-300 z-10">
                            {char.name.slice(0, 1)}
                          </span>
                          {isMe && (
                            <Crown className="absolute top-0.5 right-0.5 w-3 h-3 text-amber-500 z-10" />
                          )}
                          {/* HP Bar Overlay */}
                          <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-950">
                            <div
                              className={cn(
                                "h-full transition-all",
                                hpPercent > 50
                                  ? "bg-emerald-500"
                                  : hpPercent > 25
                                  ? "bg-amber-500"
                                  : "bg-rose-500"
                              )}
                              style={{ width: `${hpPercent}%` }}
                            />
                          </div>
                        </div>
                      </div>
                      {isMyTurn && (
                        <div className="absolute -top-1 -right-1 z-20 bg-indigo-600 text-[8px] font-bold text-white px-1.5 py-0.5 rounded border border-indigo-400 animate-pulse shadow-lg">
                          TURN
                        </div>
                      )}
                    </div>
                  </TooltipTrigger>
                  <TooltipContent
                    side="right"
                    className="bg-slate-900 border-slate-700 p-3 w-56"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <h3
                          className={cn(
                            "text-sm font-medium",
                            isMe ? "text-indigo-300" : "text-slate-200"
                          )}
                        >
                          {char.name}
                        </h3>
                        {isMe && <Crown className="w-3 h-3 text-amber-500" />}
                      </div>
                      <p className="text-xs text-slate-500">
                        Lvl 1 {char.class}
                      </p>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-500 flex items-center gap-1">
                            <Heart className="w-3 h-3 text-rose-500" /> HP
                          </span>
                          <span className="text-slate-300">
                            {char.hp} / {char.maxHp}
                          </span>
                        </div>
                        <Progress
                          value={hpPercent}
                          className="h-1.5 bg-slate-950"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/50">
                        <div className="flex items-center gap-1.5 text-xs text-slate-400">
                          <Shield className="w-3.5 h-3.5 text-slate-500" />
                          <span>AC 14</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-400">
                          <Zap className="w-3.5 h-3.5 text-amber-500/70" />
                          <span>Init +3</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 pt-2 border-t border-slate-800/50">
                        <Coins className="w-3.5 h-3.5 text-yellow-500" />
                        <span className="text-yellow-500 font-medium">
                          {char.gold} GP
                        </span>
                      </div>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            );
          }

          // Expanded view: Full character card
          const showBubble = showLastRoll && lastRoll?.characterId === char.id;

          return (
            <Popover open={showBubble} modal={false} key={char.id}>
              <PopoverTrigger asChild>
                <div
                  className={cn(
                    "group relative p-3 rounded-lg border transition-all duration-200",
                    isMyTurn
                      ? "bg-indigo-950/30 border-indigo-500/50 shadow-[0_0_15px_rgba(99,102,241,0.15)]"
                      : "bg-slate-900/50 border-slate-800 hover:border-slate-700"
                  )}
                >
                  {/* Turn Indicator */}
                  {isMyTurn && (
                    <div className="absolute -left-0.5 top-1/2 -translate-y-1/2 w-1 h-12 bg-indigo-500 rounded-r-full" />
                  )}

                  {/* Header */}
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded bg-slate-800 flex items-center justify-center border border-slate-700">
                        <span className="text-sm font-bold text-slate-300">
                          {char.name.slice(0, 1)}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h3
                            className={cn(
                              "text-sm font-medium leading-none",
                              isMe ? "text-indigo-300" : "text-slate-200"
                            )}
                          >
                            {char.name}
                          </h3>
                          {isMe && <Crown className="w-3 h-3 text-amber-500" />}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Lvl 1 {char.class}
                        </p>
                      </div>
                    </div>
                    {isMyTurn && (
                      <span className="bg-indigo-600 border border-indigo-400 text-[10px] font-bold text-white px-1.5 py-0.5 rounded shadow-[0_0_10px_rgba(79,70,229,0.5)] animate-pulse">
                        TURN
                      </span>
                    )}
                  </div>

                  {/* Stats Grid */}
                  <div className="space-y-2">
                    {/* HP Bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-500 flex items-center gap-1">
                          <Heart className="w-3 h-3 text-rose-500" /> HP
                        </span>
                        <span className="text-slate-300">
                          {char.hp} / {char.maxHp}
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-rose-500 transition-all duration-300"
                          style={{ width: `${hpPercent}%` }}
                        />
                      </div>
                    </div>

                    {/* Secondary Stats */}
                    {/* Secondary Stats */}
                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/50 mt-2">
                      <div className="flex items-center gap-1.5 text-xs text-slate-400">
                        <Shield className="w-3.5 h-3.5 text-slate-500" />
                        <span>AC 14</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400">
                        <Zap className="w-3.5 h-3.5 text-amber-500/70" />
                        <span>Init +3</span>
                      </div>
                    </div>
                    {/* Gold Display */}
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 pt-2 border-t border-slate-800/50 mt-1">
                      <Coins className="w-3.5 h-3.5 text-yellow-500" />
                      <span className="text-yellow-500 font-medium tracking-wide">
                        {char.gold} GP
                      </span>
                    </div>

                    {/* Spell Slots (Level 1 focus for UI) */}
                    {char.spellSlots && char.spellSlots[1] && (
                      <div className="mt-2 pt-1 border-t border-slate-800/50 flex items-center justify-between text-xs text-slate-400">
                        <div className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                          <span>Slots Lvl 1</span>
                        </div>
                        <div className="flex gap-1">
                          {Array.from({ length: char.spellSlots[1].max }).map(
                            (_, i) => (
                              <div
                                key={i}
                                className={cn(
                                  "w-2 h-2 rounded-full border border-indigo-500/50",
                                  i < char.spellSlots![1].current
                                    ? "bg-indigo-500 shadow-[0_0_5px_rgba(99,102,241,0.5)]"
                                    : "bg-transparent"
                                )}
                              />
                            )
                          )}
                        </div>
                      </div>
                    )}

                    {/* Status Effects */}
                    {char.conditions && char.conditions.length > 0 && (
                      <div className="flex gap-1 flex-wrap mt-2">
                        {char.conditions.map((cond, i) => (
                          <span
                            key={i}
                            className="px-1.5 py-0.5 rounded bg-rose-950/50 border border-rose-900/50 text-[10px] text-rose-300 flex items-center gap-1"
                          >
                            <Skull className="w-3 h-3" /> {cond}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </PopoverTrigger>
              <PopoverContent
                side="right"
                align="start"
                sideOffset={-12}
                className="w-auto p-0 border-none bg-transparent shadow-none overflow-visible z-50"
              >
                <div
                  className={cn(
                    "ml-2 p-3 rounded-xl relative animate-in fade-in slide-in-from-left-2 backdrop-blur-md min-w-[140px]",
                    lastRoll?.naturalResult === 20
                      ? "bg-slate-900/95 border border-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.6)] animate-pulse" // Crit Success
                      : lastRoll?.naturalResult === 1
                      ? "bg-rose-950/90 border border-rose-500 shadow-[0_0_30px_rgba(244,63,94,0.6)]" // Crit Fail
                      : lastRoll?.success
                      ? "bg-slate-900/95 border border-emerald-500/50 shadow-[0_0_20px_rgba(16,185,129,0.3)]" // Success
                      : "bg-slate-900/95 border border-rose-500/50 shadow-[0_0_20px_rgba(244,63,94,0.3)]" // Fail
                  )}
                >
                  {/* Speech Bubble Tail */}
                  <div
                    className={cn(
                      "absolute top-6 -left-1.5 w-3 h-3 border-l border-b rotate-45",
                      lastRoll?.naturalResult === 20
                        ? "bg-slate-900 border-amber-400"
                        : lastRoll?.naturalResult === 1
                        ? "bg-rose-950 border-rose-500"
                        : lastRoll?.success
                        ? "bg-slate-900 border-emerald-500/50"
                        : "bg-slate-900 border-rose-500/50"
                    )}
                  />

                  <div className="flex flex-col gap-1">
                    <span
                      className={cn(
                        "text-[10px] uppercase font-bold tracking-wider truncate max-w-[120px]",
                        lastRoll?.naturalResult === 20
                          ? "text-amber-200"
                          : "text-slate-400"
                      )}
                    >
                      {lastRoll?.reason || "Action"}
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span
                        className={cn(
                          "text-2xl font-black tabular-nums leading-none",
                          lastRoll?.naturalResult === 20
                            ? "text-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.8)]"
                            : lastRoll?.naturalResult === 1
                            ? "text-rose-500 drop-shadow-[0_0_10px_rgba(244,63,94,0.8)]"
                            : lastRoll?.success
                            ? "text-emerald-400 drop-shadow-md"
                            : "text-rose-400 drop-shadow-md"
                        )}
                      >
                        {lastRoll?.result}
                      </span>
                      <span
                        className={cn(
                          "text-xs font-bold",
                          lastRoll?.naturalResult === 20
                            ? "text-amber-400"
                            : lastRoll?.naturalResult === 1
                            ? "text-rose-500"
                            : lastRoll?.success
                            ? "text-emerald-500"
                            : "text-rose-500"
                        )}
                      >
                        {lastRoll?.naturalResult === 20
                          ? "CRIT!"
                          : lastRoll?.naturalResult === 1
                          ? "BOTCH!"
                          : lastRoll?.success
                          ? "SUCCESS"
                          : "MISS"}
                      </span>
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          );
        })}
      </div>
    </div>
  );
}
