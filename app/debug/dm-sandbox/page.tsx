"use client";

import { useState, useEffect, useRef } from "react";

export default function DMSandbox() {
  const [input, setInput] = useState("");
  const [campaignId, setCampaignId] = useState("test-campaign");
  const [characterId, setCharacterId] = useState("player-1");
  const [events, setEvents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [events]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    setIsLoading(true);
    const newEvent = { type: 'player', content: input, timestamp: Date.now() };
    setEvents(prev => [...prev, newEvent]);
    setInput("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: input }],
          campaignId,
          characterId
        }),
      });

      if (!response.ok) throw new Error("Failed to send action");

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let aiText = "";
      let signalsStr = "";
      let isSignals = false;

      while (true) {
        const { done, value } = await reader!.read();
        if (done) break;
        const chunk = decoder.decode(value);
        
        if (chunk.includes("__SIGNALS__")) {
          const parts = chunk.split("__SIGNALS__");
          aiText += parts[0];
          signalsStr += parts[1];
          isSignals = true;
        } else if (isSignals) {
          signalsStr += chunk;
        } else {
          aiText += chunk;
        }
      }

      let signals = {};
      try {
         signals = JSON.parse(signalsStr.trim());
      } catch (e) {}

      setEvents(prev => [...prev, { 
        type: 'ai', 
        content: aiText, 
        signals, 
        timestamp: Date.now() 
      }]);

    } catch (err: any) {
      setEvents(prev => [...prev, { type: 'error', content: err.message, timestamp: Date.now() }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-100 font-mono p-4">
      <header className="flex justify-between items-center border-b border-slate-800 pb-2 mb-4">
        <h1 className="text-xl font-bold text-indigo-400">DM AI + PLAYER SANDBOX [DEBUG]</h1>
        <div className="flex gap-4 text-xs">
          <span>Campaign: <input value={campaignId} onChange={e => setCampaignId(e.target.value)} className="bg-slate-900 border border-slate-700 px-1" /></span>
          <span>Actor: <input value={characterId} onChange={e => setCharacterId(e.target.value)} className="bg-slate-900 border border-slate-700 px-1" /></span>
        </div>
      </header>

      <div className="flex flex-1 gap-4 overflow-hidden">
        {/* Left: Input & History */}
        <div className="flex-1 flex flex-col bg-slate-900 rounded border border-slate-800 p-4">
          <div className="flex-1 overflow-auto mb-4 space-y-4 pr-2" ref={scrollRef}>
            {events.map((ev, i) => (
              <div key={i} className={`p-2 rounded ${ev.type === 'player' ? 'bg-indigo-900/40 border-l-4 border-indigo-500' : ev.type === 'error' ? 'bg-red-900/40' : 'bg-slate-800/40 border-l-4 border-emerald-500'}`}>
                <div className="text-[10px] text-slate-500 mb-1">{new Date(ev.timestamp).toLocaleTimeString()} [{ev.type.toUpperCase()}]</div>
                <div className="text-sm whitespace-pre-wrap">{ev.content}</div>
              </div>
            ))}
          </div>
          <form onSubmit={handleSubmit} className="flex gap-2">
            <input 
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Type player input..."
              className="flex-1 bg-slate-950 border border-slate-700 p-2 text-sm focus:outline-none focus:border-indigo-500"
              disabled={isLoading}
            />
            <button 
              type="submit" 
              className="bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-sm disabled:opacity-50"
              disabled={isLoading}
            >
              {isLoading ? "PROCESING..." : "SUBMIT"}
            </button>
          </form>
        </div>

        {/* Right: Signal & Engine Inspector */}
        <div className="w-96 flex flex-col gap-4">
          <div className="flex-1 bg-slate-900 rounded border border-slate-800 p-4 overflow-auto">
            <h2 className="text-sm font-bold text-indigo-300 border-b border-slate-700 mb-2 pb-1">INTERNAL SIGNALS</h2>
            {events.filter(e => e.type === 'ai').slice(-1).map((ev, i) => (
              <div key={i} className="text-[10px] space-y-4">
                <div>
                  <div className="text-emerald-400 font-bold mb-1">Action Intent:</div>
                  <pre className="bg-black/40 p-2 rounded overflow-auto">{JSON.stringify(ev.signals.intent || {}, null, 2)}</pre>
                </div>
                <div>
                  <div className="text-indigo-400 font-bold mb-1">State Updates:</div>
                  <pre className="bg-black/40 p-2 rounded overflow-auto">{JSON.stringify({ 
                    create: ev.signals.createEntities?.length || 0,
                    modify: ev.signals.modifyEntities?.length || 0,
                    memory: ev.signals.createMemories?.length || 0
                  }, null, 2)}</pre>
                </div>
                <div>
                  <div className="text-slate-400 font-bold mb-1">Raw Signals:</div>
                  <pre className="bg-black/40 p-2 rounded overflow-auto text-[8px]">{JSON.stringify(ev.signals, null, 2)}</pre>
                </div>
              </div>
            ))}
          </div>
          <div className="h-48 bg-slate-900 rounded border border-slate-800 p-4">
            <h2 className="text-sm font-bold text-indigo-300 border-b border-slate-700 mb-2 pb-1">ENGINE STATUS</h2>
            <div className="text-[10px] space-y-1">
              <div className="flex justify-between"><span>Authority:</span> <span className="text-emerald-500">ENGINE_GATE</span></div>
              <div className="flex justify-between"><span>Memory Budget:</span> <span className="text-indigo-400">2000 chars</span></div>
              <div className="flex justify-between"><span>Gating:</span> <span className="text-amber-500">LLM_VALIDATED</span></div>
              <div className="mt-4 p-2 bg-indigo-900/20 border border-indigo-900/50 rounded text-indigo-300 italic">
                The engine validates all AI signals before state mutation.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
