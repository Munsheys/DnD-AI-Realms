"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Send, Zap, Shield, Eye, MessageCircle, Map, BedDouble, Search } from "lucide-react";
import { Phase } from "@/lib/types/game";

interface ActionPanelProps {
  phase: Phase;
  choices: string[];
  onActionSubmit: (action: string) => void;
  isMyTurn: boolean;
  inputValue: string;
  onInputChange: (value: string) => void;
}

export function ActionPanel({
  phase,
  choices,
  onActionSubmit,
  isMyTurn,
  inputValue,
  onInputChange,
}: ActionPanelProps) {
  const handleCustomSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputValue.trim() || !isMyTurn) return;
    onActionSubmit(inputValue);
    onInputChange("");
  };

  const isDisabled = !isMyTurn || phase !== "PLAYER_INPUT";

  // Helper icons for generic fallback mapping
  const getActionIcon = (text: string) => {
    const lower = text.toLowerCase();
    if (lower.includes("attack") || lower.includes("fight"))
      return <Zap className="w-4 h-4 text-rose-400" />;
    if (lower.includes("defend") || lower.includes("hide"))
      return <Shield className="w-4 h-4 text-blue-400" />;
    if (lower.includes("look") || lower.includes("investigate"))
      return <Eye className="w-4 h-4 text-emerald-400" />;
    return <MessageCircle className="w-4 h-4 text-amber-400" />;
  };

  return (
    <div className="w-full space-y-2">
      {/* Generated Choices Grid */}
      <div className="grid grid-cols-1 gap-2">
        {choices.map((choice, index) => (
          <Button
            key={index}
            variant="outline"
            disabled={isDisabled}
            onClick={() => onActionSubmit(choice)}
            className="h-auto py-2.5 px-4 justify-start text-left bg-slate-900 border-slate-600 hover:bg-slate-800 hover:border-indigo-400 hover:shadow-md transition-all group relative overflow-hidden"
          >
            <div className="mr-3 p-1.5 rounded-full bg-slate-800 group-hover:bg-slate-700 transition-colors border border-slate-700">
              {getActionIcon(choice)}
            </div>
            <span className="text-slate-100 group-hover:text-white text-sm font-medium line-clamp-2 leading-snug">
              {choice}
            </span>
            {/* Hover effect bar */}
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity" />
          </Button>
        ))}
      </div>

      {/* System Procedures Row */}
      <div className="grid grid-cols-3 gap-2 py-1">
          <Button 
            variant="ghost" 
            size="sm" 
            disabled={isDisabled}
            onClick={() => onActionSubmit("[SYSTEM_ACTION_SEARCH]")}
            className="h-9 gap-2 text-[10px] uppercase font-black tracking-widest bg-slate-950/40 border border-slate-800 hover:border-emerald-500/50 text-emerald-400/70 hover:text-emerald-300 transition-all shadow-inner"
          >
              <Search className="w-3 h-3" /> Search
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            disabled={isDisabled}
            onClick={() => onActionSubmit("[SYSTEM_ACTION_REST_SHORT]")}
            className="h-9 gap-2 text-[10px] uppercase font-black tracking-widest bg-slate-950/40 border border-slate-800 hover:border-amber-500/50 text-amber-400/70 hover:text-amber-300 transition-all shadow-inner"
          >
              <Map className="w-3 h-3" /> Short Rest
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            disabled={isDisabled}
            onClick={() => onActionSubmit("[SYSTEM_ACTION_REST_LONG]")}
            className="h-9 gap-2 text-[10px] uppercase font-black tracking-widest bg-slate-950/40 border border-slate-800 hover:border-indigo-500/50 text-indigo-400/70 hover:text-indigo-300 transition-all shadow-inner"
          >
              <BedDouble className="w-3 h-3" /> Long Rest
          </Button>
      </div>

      {/* Custom Input */}
      <form onSubmit={handleCustomSubmit} className="relative">
        <Textarea
          value={inputValue}
          onChange={(e) => onInputChange(e.target.value)}
          disabled={isDisabled}
          placeholder={
            isDisabled
              ? "Waiting for narrator..."
              : "Describe your own action..."
          }
          className="min-h-[40px] pr-10 py-2 bg-slate-950 border-slate-800 focus:border-indigo-500 resize-none text-slate-200 text-sm"
          onKeyDown={(e: React.KeyboardEvent<HTMLTextAreaElement>) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleCustomSubmit();
            }
          }}
        />
        <Button
          type="submit"
          size="icon"
          disabled={!inputValue.trim() || isDisabled}
          className="absolute right-1.5 bottom-1.5 h-7 w-7 bg-indigo-600 hover:bg-indigo-500"
        >
          <Send className="w-3.5 h-3.5" />
        </Button>
      </form>
    </div>
  );
}
