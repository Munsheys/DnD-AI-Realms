"use client";

import { useChat } from "@ai-sdk/react";
import { useRef, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useUser } from "@clerk/nextjs";
import { Send, User, Bot, Dna, Shield, Map as MapIcon, History, Sword, Sparkles, ChevronLeft, ChevronRight, BookOpen, Save, Settings } from "lucide-react";
import { useGameState } from "@/lib/hooks/useGameState";
import { SceneGraph } from "./SceneGraph";
import { DiscoveryPopup } from "./DiscoveryPopup";
import { TradeNegotiation } from "./TradeNegotiation";
import { GroupSyncPopup } from "./GroupSyncPopup";
import { cn } from "@/lib/utils";

export function GameSession({ campaignId }: { campaignId?: string }) {
  const { user, isLoaded } = useUser();
  const isGuest = isLoaded && !user;
  const { gameState, loading: stateLoading } = useGameState(campaignId);
  const isHost = gameState && user && gameState.campaignSeed && (gameState as any).hostId === user.id;
  
  // Identify current user's character entity ID
  const charId = gameState ? Object.values(gameState.entities).find(e => e.type === 'player' && (e.data as any).userId === user?.id)?.id : undefined;

  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    append,
    setInput,
    isLoading: aiLoading,
  } = useChat({
    api: "/api/chat",
    body: { campaignId, characterId: charId },
  } as any) as any;

  const bottomRef = useRef<HTMLDivElement>(null);
  const [choices, setChoices] = useState<string[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [viewMode, setViewMode] = useState<"chat" | "story">("chat");
  const [discoveryData, setDiscoveryData] = useState<any>(null);
  const [isDiscoveryOpen, setIsDiscoveryOpen] = useState(false);

  const onSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim()) return;
    setChoices([]);
    handleSubmit(e);
  };

  const handleChoice = (choiceText: string) => {
    setChoices([]);
    append({ role: "user", content: choiceText });
  };

  const filteredMessages = viewMode === "story" 
    ? messages.filter((m: any) => m.role === "assistant")
    : messages;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [filteredMessages, aiLoading]);

  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage?.role === "assistant" && !aiLoading) {
      // 1. Choice extraction
      const matches = [];
      for (let i = 1; i <= 4; i++) {
        const regex = new RegExp(`<CHOICE_${i}>(.*?)</CHOICE_${i}>`, "s");
        const match = lastMessage.content.match(regex);
        if (match) matches.push(match[1].trim());
      }
      if (matches.length > 0) setChoices(matches);

      // 2. Discovery/Signals extraction
      const signalsMatch = lastMessage.content.match(/__SIGNALS__\n([\s\S]*)$/);
      if (signalsMatch) {
          try {
              const signals = JSON.parse(signalsMatch[1]);
              if (signals.requiresApproval) {
                  const intent = signals.intent;
                  setDiscoveryData({
                      type: intent?.intent === "combat" ? "ACTION" : "ITEM",
                      name: intent?.proposedAction?.name || intent?.actionText,
                      details: intent?.proposedAction?.effect || intent?.reason,
                      cost: intent?.proposedAction?.resourceCost,
                      uncertain: signals.isUncertain
                  });
                  setIsDiscoveryOpen(true);
              }
              
              if (signals.tradeDeal) {
                  setDiscoveryData((prev: any) => ({ ...prev, tradeDeal: signals.tradeDeal }));
              }
          } catch (e) {
              console.error("Failed to parse signals", e);
          }
      }
    }
  }, [messages, aiLoading]);

  const handleAcceptDiscovery = async (payload: any) => {
    setIsDiscoveryOpen(false);
    // Send acceptance to engine - this will formally learn it and resume
    append({ 
        role: "user", 
        content: `[SYSTEM_ACCEPT] ${payload.name}`,
    });
  };

  const handleDeclineDiscovery = () => {
    setIsDiscoveryOpen(false);
    append({ 
        role: "user", 
        content: `[SYSTEM_DECLINE] I'll pass on that.`,
    });
  };

  // --- Negotiation Handlers ---
  const handleTradeAccept = async () => {
    append({ role: "user", content: `[SYSTEM_TRADE_ACCEPT]` });
  };

  const handleTradeCounter = async (amount: number) => {
    append({ role: "user", content: `[SYSTEM_TRADE_COUNTER] ${amount}` });
  };

  const handleTradeReject = async () => {
    append({ role: "user", content: `[SYSTEM_TRADE_REJECT]` });
  };

  // --- Sync Handlers ---
  const handleSyncAccept = async () => {
    append({ role: "user", content: `[SYSTEM_SYNC_ACCEPT] ${charId}` });
  };

  const handleSyncReject = async () => {
    append({ role: "user", content: `[SYSTEM_SYNC_REJECT] ${charId}` });
  };

  const cleanContent = (content: string) => {
    let clean = content;
    for (let i = 1; i <= 4; i++) {
      clean = clean.replace(new RegExp(`<CHOICE_${i}>.*?</CHOICE_${i}>`, "gs"), "");
    }
    return clean.replace(/__SIGNALS__[\s\S]*$/, "").trim();
  };

  if (stateLoading) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-950">
        <div className="flex flex-col items-center gap-4">
          <Dna className="w-12 h-12 text-indigo-500 animate-spin" />
          <p className="text-slate-400 font-mono animate-pulse">SYNCHRONIZING WITH REALM...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full bg-slate-950 text-slate-200 overflow-hidden">
      {/* Main Campaign Container */}
      <div className="flex-1 flex flex-col h-full min-w-0 border-r border-slate-900 shadow-2xl z-10">
        {/* Header */}
        <header className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-900/40 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-black text-indigo-400 flex items-center gap-2 drop-shadow-[0_0_10px_rgba(129,140,248,0.3)]">
              <Sparkles className="w-6 h-6" />
              DM CORE
            </h1>
            <div className="h-4 w-px bg-slate-800" />
            <div className="flex items-center gap-2 bg-slate-950/50 px-3 py-1 rounded-full border border-slate-800">
              {(() => {
                const currentSceneId = (user && gameState?.playerPositions) ? gameState.playerPositions[user.id] : gameState?.scene.location;
                const isCombatActive = currentSceneId ? gameState?.activeCombats[currentSceneId]?.isActive : false;
                
                return (
                  <>
                    <div className={cn("w-2 h-2 rounded-full", isCombatActive ? "bg-rose-500 animate-pulse" : "bg-emerald-500")} />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      {isCombatActive ? "Combat Phase" : "Exploration"}
                    </span>
                  </>
                );
              })()}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <nav className="flex bg-slate-950/80 p-1 rounded-lg border border-slate-800 mr-4">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setViewMode("chat")}
                className={cn("text-xs font-bold gap-2", viewMode === "chat" ? "bg-indigo-600 text-white shadow-lg" : "text-slate-500")}
              >
                <History className="w-3.5 h-3.5" /> LIVE
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setViewMode("story")}
                className={cn("text-xs font-bold gap-2", viewMode === "story" ? "bg-indigo-600 text-white shadow-lg" : "text-slate-500")}
              >
                <BookOpen className="w-3.5 h-3.5" /> RECAP
              </Button>
            </nav>

            <Button 
              variant="outline" 
              size="icon" 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className={cn("border-slate-800 bg-slate-900/50 text-slate-400", isSidebarOpen && "bg-indigo-900/20 text-indigo-400 border-indigo-500/30")}
            >
              <MapIcon className="w-4 h-4" />
            </Button>
          </div>
        </header>

        {/* Dynamic Realm View (Chat or Story) */}
        <ScrollArea className="flex-1 p-6 relative">
          <div className="max-w-3xl mx-auto space-y-8 pb-12">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-6">
                <div className="w-20 h-20 rounded-full bg-indigo-900/20 border border-indigo-500/30 flex items-center justify-center animate-bounce duration-[3000ms]">
                  <Sword className="w-10 h-10 text-indigo-400" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-2xl font-black text-slate-100 uppercase tracking-tighter">Your legend begins here.</h2>
                  <p className="text-slate-500 max-w-sm mx-auto leading-relaxed italic">"Fate is a tapestry woven by choice and chance. What thread will you pull?"</p>
                </div>
                <Button
                  onClick={() => append({ role: "user", content: "Start the adventure" })}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-black px-8 py-6 rounded-xl shadow-[0_0_20px_rgba(79,70,229,0.4)] transition-all hover:scale-105"
                >
                  BEGIN ADVENTURE
                </Button>
              </div>
            )}

            {filteredMessages.map((m: any) => (
              <div key={m.id} className={cn("flex flex-col gap-3 group animate-in fade-in slide-in-from-bottom-2", m.role === "user" ? "items-end" : "items-start")}>
                <div className={cn("flex items-center gap-3", m.role === "user" ? "flex-row-reverse" : "flex-row")}>
                  <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center transform transition-transform group-hover:rotate-12", m.role === "user" ? "bg-indigo-600 shadow-indigo-500/20" : "bg-rose-600 shadow-rose-500/20")}>
                    {m.role === "user" ? <User size={16} /> : <Bot size={16} />}
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                    {m.role === "user" ? (user?.firstName || "HERO") : "DUNGEON MASTER"}
                  </span>
                </div>
                
                <div className={cn(
                  "max-w-[85%] rounded-2xl p-5 shadow-xl transition-all border",
                  m.role === "user" 
                    ? "bg-indigo-950/40 border-indigo-500/30 text-indigo-50 rounded-tr-none" 
                    : "bg-slate-900/60 border-slate-800/80 text-slate-300 rounded-tl-none backdrop-blur-sm"
                )}>
                  <div className="prose prose-invert max-w-none prose-p:my-2 prose-headings:text-indigo-300 prose-strong:text-amber-400 prose-blockquote:border-indigo-500 prose-blockquote:bg-indigo-950/20">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {m.role === "assistant" && !aiLoading ? cleanContent(m.content) : m.content}
                    </ReactMarkdown>
                  </div>
                </div>
              </div>
            ))}

            {aiLoading && (
              <div className="flex gap-4 items-center">
                <div className="w-8 h-8 rounded-lg bg-rose-900/30 border border-rose-500/20 flex items-center justify-center animate-pulse">
                  <Bot size={16} className="text-rose-400" />
                </div>
                <div className="flex gap-1.5 p-3 rounded-full bg-slate-900/40 border border-slate-800">
                  <div className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-bounce [animation-delay:-0.3s]" />
                  <div className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-bounce [animation-delay:-0.15s]" />
                  <div className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-bounce" />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

            <DiscoveryPopup 
              isOpen={isDiscoveryOpen}
              data={discoveryData}
              onAccept={handleAcceptDiscovery}
              onDecline={handleDeclineDiscovery}
            />

            {/* Trade Negotiation Overlay */}
            {gameState?.phase === "TRADING" && discoveryData?.tradeDeal && (
                <TradeNegotiation 
                    npcName={discoveryData.tradeDeal.npcName || "The Merchant"}
                    itemName={discoveryData.tradeDeal.itemName || "Item"}
                    basePrice={discoveryData.tradeDeal.basePrice || 100}
                    currentOffer={discoveryData.tradeDeal.currentOffer || 0}
                    merchantCounter={discoveryData.tradeDeal.merchantCounter}
                    onAccept={handleTradeAccept}
                    onCounter={handleTradeCounter}
                    onReject={handleTradeReject}
                />
            )}

            {/* Group Action Sync Overlay */}
            {gameState?.phase === "GROUP_SYNC" && gameState.groupAction && (
                <GroupSyncPopup 
                    proposerName={gameState.entities[gameState.groupAction.proposingPlayerId]?.name || "Ally"}
                    actionText={gameState.groupAction.actionText}
                    involvedPlayerNames={gameState.groupAction.targetPlayerIds.map(id => gameState.entities[id]?.name || "???")}
                    acceptedPlayerNames={gameState.groupAction.acceptedPlayerIds.map(id => gameState.entities[id]?.name || "???")}
                    expiresAt={gameState.groupAction.expiresAt}
                    onAccept={handleSyncAccept}
                    onReject={handleSyncReject}
                />
            )}
          </ScrollArea>

        {/* Action Controls */}
        <footer className="p-4 border-t border-slate-900 bg-slate-950/80 backdrop-blur-xl">
          <div className="max-w-3xl mx-auto space-y-4">
            {choices.length > 0 && !aiLoading && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-2 animate-in slide-in-from-bottom-4 duration-500">
                {choices.map((choice, i) => (
                  <Button
                    key={i}
                    variant="outline"
                    className="h-auto py-4 px-5 justify-start text-left border-indigo-500/20 hover:border-indigo-500/60 hover:bg-indigo-500/10 transition-all rounded-xl group relative overflow-hidden"
                    onClick={() => handleChoice(choice)}
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/0 via-indigo-500/5 to-indigo-500/0 transform -translate-x-full group-hover:translate-x-full duration-1000" />
                    <span className="mr-3 font-black text-indigo-400 text-sm w-4 italic">{i + 1}.</span>
                    <span className="text-slate-300 text-sm font-medium">{choice}</span>
                  </Button>
                ))}
              </div>
            )}

            <form onSubmit={onSubmit} className="flex gap-3 bg-slate-900/80 p-2 rounded-2xl border border-slate-800 shadow-2xl focus-within:border-indigo-500/50 transition-all">
              <Input
                value={input}
                onChange={handleInputChange}
                placeholder="Declare your intent..."
                className="flex-1 bg-transparent border-none focus-visible:ring-0 text-slate-100 placeholder:text-slate-600 h-14 text-base"
                disabled={aiLoading}
              />
              <Button
                type="submit"
                disabled={aiLoading || !input}
                className="h-14 w-14 rounded-xl bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-600/20 active:scale-95 transition-all"
              >
                <Send size={24} />
              </Button>
            </form>
          </div>
        </footer>
      </div>

      {/* Sidebar Map */}
      <aside className={cn(
        "bg-slate-900/30 border-l border-slate-800 transition-all duration-500 ease-in-out relative flex flex-col",
        isSidebarOpen ? "w-[400px]" : "w-0 overflow-hidden"
      )}>
        <div className="p-6 h-full flex flex-col min-w-[400px]">
          <SceneGraph state={gameState!} />
          
          <div className="mt-6 flex-1 bg-slate-950/50 rounded-2xl border border-slate-800/50 p-6 flex flex-col gap-6 overflow-y-auto">
            <div className="space-y-4">
              <h4 className="text-xs font-black uppercase tracking-widest text-slate-500 flex items-center gap-2">
                <History className="w-4 h-4" /> Party Status
              </h4>
              <div className="space-y-4">
                {Object.values(gameState?.entities || {}).filter(e => e.type === 'player').map((p: any) => (
                  <div key={p.id} className="bg-slate-910/50 p-4 rounded-xl border border-slate-800/50 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-bold text-slate-200">{p.name}</span>
                      <span className="text-[10px] font-black text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded tracking-wide">LVL {p.data.level}</span>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-slate-500 font-bold">
                        <span>HP</span>
                        <span>{p.data.hp}/{p.data.maxHp}</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800/50">
                        <div className="h-full bg-rose-600 transition-all shadow-[0_0_8px_rgba(225,29,72,0.4)]" style={{ width: `${(p.data.hp / p.data.maxHp) * 100}%` }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Host Controls */}
            {isHost && (
              <div className="space-y-4 pt-6 border-t border-slate-800/50">
                <h4 className="text-xs font-black uppercase tracking-widest text-indigo-400 flex items-center gap-2">
                  <Shield className="w-4 h-4" /> Host Commands
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="bg-slate-900/50 border-slate-800 text-[10px] font-bold h-10 gap-2 hover:bg-emerald-600/10 hover:border-emerald-500/50 hover:text-emerald-400 transition-all"
                    onClick={() => console.log("Manual Save Triggered")}
                  >
                    <Save className="w-3.5 h-3.5" /> SNAPSHOT
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="bg-slate-900/50 border-slate-800 text-[10px] font-bold h-10 gap-2 hover:bg-indigo-600/10 hover:border-indigo-500/50 hover:text-indigo-400 transition-all"
                  >
                    <Settings className="w-3.5 h-3.5" /> REALM
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
