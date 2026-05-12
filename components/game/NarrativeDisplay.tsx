"use client";

import { useEffect, useRef, useState } from "react";
import { GameMessage } from "@/lib/types/game";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  BookOpen,
  Loader2,
  History as HistoryIcon,
  ScrollText,
  X,
  User,
} from "lucide-react";
import ReactMarkdown from "react-markdown";

interface NarrativeDisplayProps {
  messages: GameMessage[];
  isTyping?: boolean;
}

export function NarrativeDisplay({
  messages,
  isTyping,
}: NarrativeDisplayProps) {
  const [showHistory, setShowHistory] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Filter out system prompts and find latest DM message
  const visibleMessages = messages.filter(
    (m) =>
      !(m.role === "system") &&
      !(m.role === "user" && m.content.startsWith("[SYSTEM]")) &&
      !(m.role === "user" && m.content.startsWith("[system]"))
  );

  const latestDmMessage = [...visibleMessages]
    .reverse()
    .find((m) => m.role === "assistant");

  // Auto-scroll history
  useEffect(() => {
    if (showHistory && scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, showHistory]);

  return (
    <div className="w-full flex-1 relative flex flex-col justify-start pt-12 md:pt-20 p-6 overflow-y-auto bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900/50 to-slate-950/90">
      {/* Main "Slide" Display */}
      <div className="w-full max-w-4xl mx-auto z-10 animate-in fade-in zoom-in-95 duration-1000 flex flex-col gap-4">
        <div className="bg-slate-900/80 backdrop-blur-md border border-indigo-500/20 shadow-2xl rounded-xl p-8 md:p-12 relative overflow-hidden flex flex-col gap-6">
          {/* Decorative Elements */}
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-indigo-500/50 to-transparent" />
          <BookOpen className="w-6 h-6 text-indigo-400 absolute top-4 left-4 opacity-50" />

          {/* Content */}
          <div className="prose prose-invert prose-2xl max-w-none prose-p:leading-relaxed prose-headings:text-indigo-200 prose-strong:text-amber-200 font-sans">
            {isTyping && !latestDmMessage ? (
              <div className="flex items-center gap-3 text-indigo-300 italic">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>The Dungeon Master is weaving the tale...</span>
              </div>
            ) : latestDmMessage ? (
              <ReactMarkdown
                components={{
                    blockquote: ({node, ...props}) => (
                        <div className="my-6 p-4 bg-indigo-950/30 border-l-2 border-indigo-500/50 rounded-r shadow-inner-md overflow-hidden relative group">
                            <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-indigo-500/5 to-transparent pointer-events-none" />
                            <div className="font-mono text-sm text-indigo-300 relative z-10 italic">
                                {props.children}
                            </div>
                        </div>
                    ),
                    strong: ({node, ...props}) => {
                        const content = String(props.children);
                        if (content === "Situation:") {
                            return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-tighter bg-amber-500/10 text-amber-400 border border-amber-500/20 mr-2">Situation</span>;
                        }
                        if (content === "Action:") {
                            return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-tighter bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mr-2">Action</span>;
                        }
                        if (content === "Resolution:") {
                            return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-tighter bg-sky-500/10 text-sky-400 border border-sky-500/20 mr-2">Resolution</span>;
                        }
                        if (content === "Engine calculation:") {
                            return <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Engine Analysis</span>;
                        }
                        return <strong className="text-amber-200 font-bold" {...props} />;
                    }
                }}
              >
                {latestDmMessage.content.replace(
                  /<CHOICE_\d>[\s\S]*?<\/CHOICE_\d>/g,
                  ""
                )}
              </ReactMarkdown>
            ) : (
              <div className="text-center text-slate-500 italic">
                Awaiting the start of your adventure...
              </div>
            )}
          </div>

          {/* Typing Indicator for updates to existing */}
          {isTyping && latestDmMessage && (
            <div className="absolute bottom-4 right-4 flex gap-1">
              <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce"></span>
              <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
              <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
            </div>
          )}
        </div>
      </div>

      {/* History Toggle */}
      <div className="absolute top-4 right-4 z-20">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowHistory(!showHistory)}
          className="bg-slate-900/50 border-slate-700 hover:bg-slate-800 text-slate-300 gap-2"
        >
          {showHistory ? (
            <HistoryIcon className="w-4 h-4 text-indigo-400" />
          ) : (
            <ScrollText className="w-4 h-4 text-indigo-400" />
          )}
          {showHistory ? "Hide History" : "Story So Far"}
        </Button>
      </div>

      {/* History Overlay (Slide over or Modal) */}
      {showHistory && (
        <div className="absolute inset-0 z-30 bg-slate-950/95 backdrop-blur-xl flex flex-col animate-in slide-in-from-right-10 duration-300">
          <div className="h-14 flex items-center justify-between px-6 border-b border-slate-800 bg-slate-900/50">
            <h3 className="font-semibold text-slate-200 flex items-center gap-2">
              <ScrollText className="w-5 h-5 text-indigo-400" />
              Adventure Log
            </h3>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowHistory(false)}
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          <ScrollArea className="flex-1 p-6">
            <div className="max-w-3xl mx-auto space-y-6">
              {visibleMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-4 ${
                    msg.role === "user" ? "flex-row-reverse" : ""
                  }`}
                >
                  <Avatar
                    className={`w-8 h-8 border ${
                      msg.role === "user"
                        ? "border-indigo-500/30"
                        : "border-purple-500/30"
                    }`}
                  >
                    <AvatarFallback
                      className={
                        msg.role === "user"
                          ? "bg-indigo-950"
                          : "bg-purple-950 text-purple-200"
                      }
                    >
                      {msg.role === "user" ? (
                        <User className="w-4 h-4" />
                      ) : (
                        "DM"
                      )}
                    </AvatarFallback>
                  </Avatar>
                  <div
                    className={`rounded-lg px-4 py-3 text-sm max-w-[85%] ${
                      msg.role === "user"
                        ? "bg-indigo-950/30 text-indigo-200 border border-indigo-500/10"
                        : "bg-slate-900 text-slate-300 border border-slate-800"
                    }`}
                  >
                    <div className="prose prose-invert prose-sm max-w-none">
                      <ReactMarkdown>
                        {msg.content.replace(
                          /<CHOICE_\d>[\s\S]*?<\/CHOICE_\d>/g,
                          ""
                        )}
                      </ReactMarkdown>
                    </div>
                    <div className="text-[10px] text-slate-600 mt-2 text-right">
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={scrollRef} />
            </div>
          </ScrollArea>
        </div>
      )}
    </div>
  );
}
