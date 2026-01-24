"use client";

import { Card, CardContent } from "@/components/ui/card";
import { CharacterOptions } from "@/lib/game/characterCreation";
import { Badge } from "@/components/ui/badge";

interface CharacterDraftCardProps {
  username: string;
  draft?: CharacterOptions;
  isReady: boolean;
  isMine: boolean;
  onEdit?: () => void; // Made optional to match usage
}

export function CharacterDraftCard({
  username,
  draft,
  isReady,
  isMine,
  onEdit,
}: CharacterDraftCardProps) {
  if (!draft) {
    return (
      <Card className={`border border-slate-800 bg-slate-950 transition-all`}>
        <CardContent className="p-4 flex items-center gap-4 opacity-50">
          <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-xl">
            👤
          </div>
          <div className="flex-1">
            <h4 className="font-bold text-slate-200">{username}</h4>
            <p className="text-xs text-slate-400">Drafting...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card
      className={`border ${
        isReady ? "border-emerald-500/50" : "border-slate-800"
      } bg-slate-950 transition-all hover:border-slate-700`}
    >
      <CardContent className="p-4 flex items-center gap-4">
        {/* Avatar Placeholder */}
        <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-xl">
          {isReady ? "⚔️" : "📝"}
        </div>

        <div className="flex-1">
          <div className="flex justify-between items-start">
            <div>
              <h4 className="font-bold text-slate-200">{draft.name}</h4>
              <p className="text-xs text-slate-400">
                Level 1 {draft.race} {draft.class}
                <span className="mx-1">•</span>
                {username}
              </p>
            </div>
            {isReady && (
              <Badge className="bg-emerald-900 text-emerald-100 hover:bg-emerald-900">
                Ready
              </Badge>
            )}
          </div>

          <div className="flex gap-2 mt-2 text-[10px] text-slate-500 uppercase font-mono">
            <div>STR {draft.stats.str}</div>
            <div>DEX {draft.stats.dex}</div>
            <div>INT {draft.stats.int}</div>
          </div>

          {/* Background & Skills */}
          <div className="flex flex-wrap gap-1 mt-3">
            {draft.background && (
              <Badge variant="outline" className="text-[9px] border-slate-700 text-slate-400 py-0 h-4">
                {draft.background}
              </Badge>
            )}
            {draft.skills?.map(skill => (
              <Badge key={skill} variant="secondary" className="text-[9px] bg-slate-900 text-slate-500 py-0 h-4 border-none">
                {skill}
              </Badge>
            ))}
          </div>
        </div>

        {isMine && onEdit && !isReady && (
          <button
            onClick={onEdit}
            className="text-xs text-indigo-400 hover:text-indigo-300 underline"
          >
            Edit
          </button>
        )}
      </CardContent>
    </Card>
  );
}
