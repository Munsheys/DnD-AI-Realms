"use client";

import React, { useEffect, useState } from "react";
import { Users, Check, X, Clock, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

interface GroupSyncPopupProps {
  proposerName: string;
  actionText: string;
  involvedPlayerNames: string[];
  acceptedPlayerNames: string[];
  expiresAt: number;
  onAccept: () => void;
  onReject: () => void;
}

export function GroupSyncPopup({
  proposerName,
  actionText,
  involvedPlayerNames,
  acceptedPlayerNames,
  expiresAt,
  onAccept,
  onReject
}: GroupSyncPopupProps) {
  const [timeLeft, setTimeLeft] = useState(0);
  const [totalTime, setTotalTime] = useState(0);

  useEffect(() => {
    const initialTime = Math.max(0, expiresAt - Date.now());
    setTotalTime(initialTime);
    
    const interval = setInterval(() => {
      const remaining = Math.max(0, expiresAt - Date.now());
      setTimeLeft(remaining);
      if (remaining <= 0) clearInterval(interval);
    }, 100);

    return () => clearInterval(interval);
  }, [expiresAt]);

  const progress = totalTime > 0 ? (timeLeft / totalTime) * 100 : 0;

  return (
    <div className="fixed top-8 left-1/2 -translate-x-1/2 z-[100] w-full max-w-lg px-4">
      <div className="bg-slate-900/90 backdrop-blur-md border-[1.5px] border-indigo-500/40 rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-top-full duration-500">
        <div className="bg-indigo-600/10 px-6 py-4 flex items-center justify-between border-b border-indigo-500/20">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-400" />
            <h3 className="font-bold text-slate-100 uppercase tracking-widest text-xs">Synchronized Action</h3>
          </div>
          <div className="flex items-center gap-1.5 text-indigo-300 font-mono text-[10px]">
            <Clock className="w-3 h-3" />
            {(timeLeft / 1000).toFixed(1)}s
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="space-y-2">
            <p className="text-xs text-slate-400 font-medium">
              <span className="text-indigo-300 font-bold">{proposerName}</span> proposed a group maneuver:
            </p>
            <div className="bg-slate-950/50 border border-slate-700/50 rounded-lg p-5 italic text-slate-200 text-lg leading-relaxed">
              "{actionText}"
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-[10px] text-slate-500 uppercase font-black tracking-widest px-1">Party Consensus</h4>
            <div className="grid grid-cols-2 gap-2">
              {involvedPlayerNames.map(name => {
                const isAccepted = acceptedPlayerNames.includes(name);
                return (
                  <div 
                    key={name}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border transition-all ${
                      isAccepted 
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300 shadow-sm shadow-emerald-500/5" 
                        : "bg-slate-800/20 border-slate-700 text-slate-500"
                    }`}
                  >
                    <span className="text-sm font-medium">{name}</span>
                    {isAccepted ? <Check className="w-4 h-4" /> : <HelpCircle className="w-4 h-4 opacity-30" />}
                  </div>
                )
              })}
            </div>
          </div>

          <p className="text-[10px] text-slate-500 text-center uppercase tracking-tight">
            <span className="text-rose-400 font-bold">Unanimous consent required.</span> Rejection by anyone cancels the action.
          </p>
        </div>

        <div className="px-6 py-4 bg-slate-950/40 flex items-center gap-4 border-t border-slate-800">
          <Button 
            variant="ghost" 
            onClick={onReject}
            className="flex-1 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border-transparent hover:border-rose-500/20 font-bold"
          >
            <X className="w-4 h-4 mr-2 text-rose-500" />
            DECLINE
          </Button>

          <Button 
            onClick={onAccept}
            className="flex-[2] bg-emerald-600 hover:bg-emerald-500 text-white font-black tracking-widest shadow-lg shadow-emerald-500/20"
          >
            <Check className="w-4 h-4 mr-2" />
            CONFIRM READY
          </Button>
        </div>

        <Progress value={progress} className="h-1 rounded-none bg-slate-800" />
      </div>
    </div>
  );
}
