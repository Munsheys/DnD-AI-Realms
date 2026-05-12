"use client";

import { Check, X, Sparkles, Sword, FlaskConical, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DiscoveryPopupProps {
  isOpen: boolean;
  onAccept: (payload: any) => void;
  onDecline: () => void;
  data: {
    type: "ACTION" | "ITEM" | "SPELL" | "TARGETING";
    name: string;
    details: string;
    cost?: string;
    uncertain?: boolean;
  } | null;
}

export function DiscoveryPopup({ isOpen, onAccept, onDecline, data }: DiscoveryPopupProps) {
  if (!isOpen || !data) return null;

  const getIcon = () => {
    switch (data.type) {
      case "ACTION": return <Sword className="w-5 h-5 text-rose-400" />;
      case "ITEM": return <FlaskConical className="w-5 h-5 text-emerald-400" />;
      case "SPELL": return <Sparkles className="w-5 h-5 text-indigo-400" />;
      default: return <ScrollText className="w-5 h-5 text-slate-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
        {/* Header */}
        <div className="p-6 border-b border-slate-800 flex items-center gap-4 bg-gradient-to-br from-indigo-500/10 to-transparent">
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 shadow-inner">
            {getIcon()}
          </div>
          <div>
            <h3 className="text-lg font-black text-slate-100 uppercase tracking-tight">
              {data.uncertain ? "Confirmation Required" : "New Discovery!"}
            </h3>
            <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest opacity-80">
              {data.type} REVEALED
            </p>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <div className="space-y-2">
            <h4 className="text-xl font-bold text-white leading-tight">{data.name}</h4>
            <p className="text-sm text-slate-400 leading-relaxed italic border-l-2 border-indigo-500/30 pl-3">
              "{data.details}"
            </p>
          </div>

          {data.cost && (
            <div className="bg-slate-950/50 p-3 rounded-lg border border-slate-800 flex justify-between items-center">
              <span className="text-[10px] font-bold text-slate-500 uppercase">Resource Cost</span>
              <span className="text-xs font-black text-rose-400">{data.cost}</span>
            </div>
          )}

          <div className="pt-4 flex gap-3">
            <Button
              onClick={onDecline}
              variant="outline"
              className="flex-1 border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white h-12 rounded-xl transition-all"
            >
              <X className="w-4 h-4 mr-2" /> REJECT
            </Button>
            <Button
              onClick={() => onAccept(data)}
              className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white h-12 rounded-xl shadow-lg shadow-indigo-600/20 active:scale-95 transition-all"
            >
              <Check className="w-4 h-4 mr-2" /> ACCEPT
            </Button>
          </div>
        </div>

        {/* Footer info */}
        <div className="px-6 py-3 bg-slate-950/30 border-t border-slate-800/50">
          <p className="text-[9px] text-slate-600 font-medium text-center">
            Accepted discoveries are added to your action inventory and saved to the Realm.
          </p>
        </div>
      </div>
    </div>
  );
}
