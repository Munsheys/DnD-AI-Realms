"use client";

import { Badge } from "@/components/ui/badge";
import { Phase, Character } from "@/lib/types/game";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface PhaseDisplayProps {
  phase: Phase;
  turnOrder: string[]; // List of character IDs
  activeCharacterId?: string;
  characters: Character[]; // To lookup details
}

export function PhaseDisplay({
  phase,
  turnOrder,
  activeCharacterId,
  characters,
}: PhaseDisplayProps) {
  const getPhaseColor = (p: Phase) => {
    switch (p) {
      case "INIT":
        return "bg-gray-500";
      case "NARRATION":
        return "bg-blue-600";
      case "PLAYER_INPUT":
        return "bg-green-600";
      case "RESOLUTION":
        return "bg-purple-600";
      case "STATE_UPDATE":
        return "bg-orange-600";
      case "CHECK_END":
        return "bg-red-600";
      case "END_SESSION":
        return "bg-gray-800";
      default:
        return "bg-slate-700";
    }
  };

  const getPhaseLabel = (p: Phase) => {
    switch (p) {
      case "NARRATION":
        return "Storytelling";
      case "PLAYER_INPUT":
        return "Your Turn";
      case "RESOLUTION":
        return "Rolling Dice";
      case "STATE_UPDATE":
        return "Updating World";
      default:
        return p;
    }
  };

  return (
    <div className="flex items-center justify-between p-4 bg-slate-900 border-b border-slate-800">
      {/* Current Phase Badge */}
      {/* Debug: 5-Stage Phase Stepper */}
      <div className="flex items-center gap-1 md:gap-4 overflow-x-auto pb-1 md:pb-0">
        {[
          { id: "INIT", label: "Init", step: 1 },
          { id: "NARRATION", label: "Story", step: 2 },
          { id: "PLAYER_INPUT", label: "Action", step: 3 },
          { id: "RESOLUTION", label: "Roll", step: 4 },
          { id: "CHECK_END", label: "Update", step: 5 }, // Grouping STATE_UPDATE/CHECK_END here basically
        ].map((stage, i) => {
          // Determine if this stage is active
          let isActive = false;
          if (phase === stage.id) isActive = true;
          // Handle grouped phases for the visual
          if (
            stage.id === "CHECK_END" &&
            (phase === "STATE_UPDATE" || phase === "END_SESSION")
          )
            isActive = true;

          return (
            <div key={stage.id} className="flex items-center">
              {/* Connector Line (except for first item) */}
              {i > 0 && (
                <div
                  className={`w-4 h-0.5 mx-1 md:mx-2 rounded ${
                    isActive ? "bg-indigo-500" : "bg-slate-800"
                  }`}
                />
              )}

              {/* Circle + Label */}
              <div
                className={`group flex flex-col items-center gap-1 transition-all duration-300 ${
                  isActive
                    ? "opacity-100 scale-105"
                    : "opacity-40 hover:opacity-70"
                }`}
              >
                <div
                  className={`
                    w-6 h-6 md:w-8 md:h-8 rounded-full flex items-center justify-center border-2 text-[10px] md:text-xs font-bold
                    ${
                      isActive
                        ? "bg-indigo-600 border-indigo-400 text-white shadow-[0_0_10px_rgba(99,102,241,0.5)]"
                        : "bg-slate-900 border-slate-700 text-slate-500"
                    }
                  `}
                >
                  {stage.step}
                </div>
                <span
                  className={`text-[9px] md:text-[10px] uppercase tracking-wider font-semibold ${
                    isActive ? "text-indigo-300" : "text-slate-600"
                  }`}
                >
                  {stage.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Right Side: Turn Order + Exit */}
      <div className="flex items-center gap-4">
        {/* Turn Order (Only generic placeholder if empty) */}
        <div className="flex items-center gap-2">
          {turnOrder.length > 0 ? (
            <div className="flex -space-x-2">
              {turnOrder.map((charId, index) => {
                const char = characters.find((c) => c.id === charId);
                const isActive = charId === activeCharacterId;

                return (
                  <div
                    key={`${charId}-${index}`}
                    className={`
                      relative rounded-full border-2 
                      ${
                        isActive
                          ? "border-yellow-400 z-10 scale-110 shadow-[0_0_10px_rgba(250,204,21,0.5)]"
                          : "border-slate-800 opacity-60"
                      }
                      transition-all duration-300
                    `}
                  >
                    <Avatar className="w-8 h-8">
                      <AvatarImage
                        src={`/avatars/${char?.race.toLowerCase()}.png`}
                      />
                      <AvatarFallback className="bg-slate-700 text-xs text-white">
                        {char?.name.substring(0, 2).toUpperCase() || "??"}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-slate-600 text-xs italic">
              Simultaneous Turns
            </div>
          )}
        </div>

        {/* Exit Button */}
        <div className="h-6 w-px bg-slate-800 hidden sm:block" />
        <Link href="/dashboard">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Exit Dungeon</span>
          </Button>
        </Link>
      </div>
    </div>
  );
}
