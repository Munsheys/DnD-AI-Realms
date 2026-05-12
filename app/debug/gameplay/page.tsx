"use client";

import { useState, Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useGameState } from "@/lib/hooks/useGameState";
import { PartySidebar } from "@/components/game/PartySidebar";
import { PlayerHud } from "@/components/game/PlayerHud";
import { SceneGraph } from "@/components/game/SceneGraph";
import { NarrativeDisplay } from "@/components/game/NarrativeDisplay";
import { Button } from "@/components/ui/button";
import { entityToCharacter, getInventoryItems, getKnownSpells } from "@/lib/game/entityHelpers";
import { Card } from "@/components/ui/card";
import { Bug, Play, Shield, Coins, Users, Zap, Loader2 } from "lucide-react";
import { GameMessage } from "@/lib/types/game";

function DebugGameplayContent() {
    const searchParams = useSearchParams();
    const campaignId = searchParams.get("campaignId") || "camp-8x2xo5";
    const { gameState, loading: stateLoading } = useGameState(campaignId);
    const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
    const [messages, setMessages] = useState<GameMessage[]>([]);
    const [isProcessing, setIsProcessing] = useState(false);
    
    // Auto-select first player if none selected
    useEffect(() => {
        if (gameState && !selectedCharId) {
            const firstPlayer = Object.keys(gameState.entities).find(id => gameState.entities[id].type === 'player');
            if (firstPlayer) setSelectedCharId(firstPlayer);
        }
    }, [gameState, selectedCharId]);

    const activeEntity = selectedCharId ? gameState?.entities[selectedCharId] : null;
    const activeChar = activeEntity && gameState ? entityToCharacter(activeEntity, gameState) : null;

    const handleDebugAction = async (text: string) => {
        if (isProcessing) return;
        setIsProcessing(true);

        // Optimistically add user message
        const userMsg: GameMessage = {
            id: `msg-${Date.now()}`,
            role: "user",
            content: text,
            timestamp: Date.now(),
            characterId: selectedCharId || undefined
        };
        setMessages(prev => [...prev, userMsg]);

        try {
            const response = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    messages: [userMsg],
                    campaignId,
                    characterId: selectedCharId,
                }),
            });

            if (!response.body) throw new Error("No response body");

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let done = false;
            let fullText = "";

            // Create a placeholder assistant message
            const assistantMsgId = `assistant-${Date.now()}`;
            setMessages(prev => [...prev, {
                id: assistantMsgId,
                role: "assistant",
                content: "",
                timestamp: Date.now()
            }]);

            while (!done) {
                const { value, done: doneReading } = await reader.read();
                done = doneReading;
                if (value) {
                    const chunk = decoder.decode(value, { stream: true });
                    fullText += chunk;
                    
                    // Update the assistant message with current text (cleaning the signals if needed)
                    setMessages(prev => prev.map(m => 
                        m.id === assistantMsgId 
                            ? { ...m, content: fullText.replace(/__SIGNALS__[\s\S]*$/, "").trim() }
                            : m
                    ));
                }
            }
        } catch (error) {
            console.error("Action error:", error);
            setMessages(prev => [...prev, {
                id: `error-${Date.now()}`,
                role: "system",
                content: `Error: ${error instanceof Error ? error.message : "Failed to process action"}`,
                timestamp: Date.now()
            }]);
        } finally {
            setIsProcessing(false);
        }
    };

    if (stateLoading || !gameState) {
        return (
            <div className="flex h-screen w-screen items-center justify-center bg-slate-950 text-indigo-400 font-mono text-center">
                <div className="flex flex-col items-center gap-4">
                    <Loader2 className="w-12 h-12 animate-spin" />
                    <p>SYNCHRONIZING WITH REALM: {campaignId}...</p>
                    <p className="text-[10px] text-slate-600 uppercase tracking-widest mt-2 px-10 max-w-md">Initializing Mechanical Debug Interface & Neutralizing Discrepancies</p>
                </div>
            </div>
        );
    }

    const players = Object.values(gameState.entities)
        .filter(e => e.type === 'player')
        .map(e => entityToCharacter(e, gameState));

    return (
        <div className="flex h-screen w-screen bg-black overflow-hidden relative">
            {/* Header / Info Bar */}
            <div className="absolute top-0 left-0 right-0 h-10 bg-slate-950 border-b border-indigo-500/20 z-[100] flex items-center px-4 justify-between backdrop-blur-md">
                <div className="flex items-center gap-2">
                    <Bug className="w-4 h-4 text-emerald-400" />
                    <span className="text-[10px] font-black uppercase text-emerald-400 tracking-widest leading-none">Mechanical Debug Interface v1.1 [STABLE]</span>
                </div>
                <div className="flex items-center gap-6">
                    {/* Character Switcher */}
                    <div className="flex items-center gap-2">
                        <span className="text-[8px] text-slate-500 font-bold uppercase">Persona Injection:</span>
                        <select 
                            value={selectedCharId || ""} 
                            onChange={(e) => setSelectedCharId(e.target.value)}
                            className="bg-slate-950 border border-slate-800 text-[10px] text-indigo-300 rounded px-2 h-6 outline-none font-sans cursor-pointer hover:border-indigo-500/50 transition-colors"
                        >
                            {players.map(p => (
                                <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                        </select>
                    </div>
                    <div className="h-4 w-px bg-slate-800" />
                    <div className="flex items-center gap-4 text-[9px] text-slate-400 font-mono uppercase tracking-tighter">
                        <span>PHASE: {gameState.phase}</span>
                        <span className={gameState.phaseType === "PRIORITY" ? "text-rose-500 font-bold" : "text-indigo-400"}>TYPE: {gameState.phaseType}</span>
                        <span>ACTOR: {gameState.activeCharacterId || "NONE"}</span>
                    </div>
                </div>
            </div>

            {/* LEFT: Party Sidebar */}
            <PartySidebar 
                characters={players} 
                activeCharacterId={selectedCharId!} 
                currentTurnId={gameState.activeCharacterId}
            />

            {/* CENTER: Main View */}
            <div className="flex-1 flex flex-col min-w-0 border-x border-slate-800 pt-10">
                <div className="flex-1 border-b border-slate-800 p-4 bg-slate-900/10 min-h-0">
                    <SceneGraph state={gameState} />
                </div>
                
                <div className="flex-[2] flex flex-col relative overflow-hidden bg-slate-950">
                    <NarrativeDisplay messages={messages} isTyping={isProcessing} />
                </div>

                {/* BOTTOM: Action Panel (DEBUG BUTTONS) */}
                <Card className="h-[300px] bg-slate-950 border-t border-indigo-500/30 rounded-none p-6 shrink-0 shadow-[0_-10px_40px_rgba(0,0,0,0.8)] z-50 overflow-y-auto custom-scrollbar">
                    <div className="max-w-5xl mx-auto space-y-6">
                        <div className="flex items-center justify-between">
                            <h4 className="text-[11px] font-black text-indigo-400 uppercase tracking-[0.2em] flex items-center gap-2">
                                <Zap className="w-4 h-4 fill-indigo-400" />
                                Action Injection Matrix
                            </h4>
                            <div className="flex gap-2">
                                {isProcessing && <span className="text-[10px] text-indigo-400 animate-pulse font-mono tracking-tighter uppercase font-black">AI Flow Active...</span>}
                            </div>
                        </div>

                        {/* Presets Grid */}
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-2">
                            <Button onClick={() => handleDebugAction("Look around")} disabled={isProcessing} variant="outline" className="h-10 border-slate-800 bg-slate-900/40 text-[10px] uppercase font-bold justify-start px-3 hover:border-indigo-500/50">
                                <span>Look Around</span>
                            </Button>
                            <Button onClick={() => handleDebugAction("I want to trade with the merchant")} disabled={isProcessing} variant="outline" className="h-10 border-amber-500/20 hover:border-amber-500 bg-amber-500/5 text-[10px] uppercase font-bold text-amber-300 justify-start px-3">
                                <span>Trade Loop</span>
                            </Button>
                            <Button onClick={() => handleDebugAction("We sneak in behind the guards")} disabled={isProcessing} variant="outline" className="h-10 border-indigo-500/20 hover:border-indigo-500 bg-indigo-500/5 text-[10px] uppercase font-bold text-indigo-300 justify-start px-3">
                                <span>Group Sync</span>
                            </Button>
                            <Button onClick={() => handleDebugAction("I attack the nearest enemy")} disabled={isProcessing} variant="outline" className="h-10 border-rose-500/20 hover:border-rose-500 bg-rose-500/5 text-[10px] uppercase font-bold text-rose-300 justify-start px-3">
                                <span>Combat Init</span>
                            </Button>
                            <Button onClick={() => handleDebugAction("I'll take a short rest")} disabled={isProcessing} variant="outline" className="h-10 border-emerald-500/20 hover:border-emerald-500 bg-emerald-500/5 text-[10px] uppercase font-bold text-emerald-300 justify-start px-3">
                                <span>Short Rest</span>
                            </Button>
                            <Button onClick={() => handleDebugAction("We set up camp for a long rest")} disabled={isProcessing} variant="outline" className="h-10 border-emerald-900/40 bg-emerald-950/20 text-[10px] uppercase font-bold text-emerald-500 justify-start px-3">
                                <span>Long Rest</span>
                            </Button>
                            <Button onClick={() => handleDebugAction("I help the wounded villager")} disabled={isProcessing} variant="outline" className="h-10 border-blue-500/20 text-[10px] uppercase font-bold text-blue-300 justify-start px-3">
                                <span>Alignment: Good</span>
                            </Button>
                            <Button onClick={() => handleDebugAction("I betray my companions")} disabled={isProcessing} variant="outline" className="h-10 border-rose-900/40 text-[10px] uppercase font-bold text-rose-600 justify-start px-3">
                                <span>Alignment: Evil</span>
                            </Button>
                            <Button onClick={() => handleDebugAction("I investigate the area thoroughly")} disabled={isProcessing} variant="outline" className="h-10 border-slate-700 text-[10px] uppercase font-bold text-slate-400 justify-start px-3">
                                <span>Perception</span>
                            </Button>
                            <Button onClick={() => handleDebugAction("I use my specialized technique")} disabled={isProcessing} variant="outline" className="h-10 border-purple-500/20 text-[10px] uppercase font-bold text-purple-300 justify-start px-3">
                                <span>Maneuver</span>
                            </Button>
                        </div>
                        
                        {/* System Protocol Signals */}
                        <div className="pt-4 border-t border-slate-800">
                             <p className="text-[10px] text-slate-600 uppercase font-black mb-3 flex items-center gap-2">
                                <Bug className="w-3 h-3" />
                                Interactive Phase Resolution Protocols
                             </p>
                             <div className="flex flex-wrap gap-2">
                                <Button onClick={() => handleDebugAction("[SYSTEM_ACCEPT]")} disabled={isProcessing} size="sm" variant="secondary" className="bg-slate-900 hover:bg-emerald-900/40 border border-slate-800 hover:border-emerald-500/50 text-[10px] h-7 font-bold">DISCOVERY: ACCEPT</Button>
                                <Button onClick={() => handleDebugAction("[SYSTEM_DECLINE]")} disabled={isProcessing} size="sm" variant="secondary" className="bg-slate-900 hover:bg-rose-900/40 border border-slate-800 hover:border-rose-500/50 text-[10px] h-7 font-bold">DISCOVERY: DECLINE</Button>
                                <div className="w-px h-7 bg-slate-800 mx-1" />
                                <Button onClick={() => handleDebugAction("[SYSTEM_TRADE_ACCEPT]")} disabled={isProcessing} size="sm" variant="secondary" className="bg-slate-900 hover:bg-amber-900/40 border border-slate-800 hover:border-amber-500/50 text-[10px] h-7 font-bold">TRADE: ACCEPT</Button>
                                <Button onClick={() => handleDebugAction("[SYSTEM_TRADE_REJECT]")} disabled={isProcessing} size="sm" variant="secondary" className="bg-slate-900 hover:bg-rose-900/40 border border-slate-800 hover:border-rose-500/50 text-[10px] h-7 font-bold">TRADE: REJECT</Button>
                                <div className="w-px h-7 bg-slate-800 mx-1" />
                                <Button onClick={() => handleDebugAction("[SYSTEM_SYNC_ACCEPT] " + selectedCharId)} disabled={isProcessing} size="sm" variant="secondary" className="bg-slate-900 hover:bg-indigo-900/40 border border-slate-800 hover:border-indigo-500/50 text-[10px] h-7 font-bold uppercase tracking-tighter">SYNC: ACCEPT (ME)</Button>
                                <Button onClick={() => handleDebugAction("[SYSTEM_SYNC_REJECT] " + selectedCharId)} disabled={isProcessing} size="sm" variant="secondary" className="bg-slate-900 hover:bg-rose-900/40 border border-slate-800 hover:border-rose-500/50 text-[10px] h-7 font-bold uppercase tracking-tighter">SYNC: REJECT (ME)</Button>
                            </div>
                        </div>
                    </div>
                </Card>
            </div>

            {/* RIGHT: Player Hud */}
            {activeChar && (
                <PlayerHud 
                    key={selectedCharId}
                    character={activeChar}
                    inventory={getInventoryItems(activeChar, gameState)}
                    spells={getKnownSpells(activeChar, gameState)}
                />
            )}
        </div>
    );
}

export default function DebugGameplayPage() {
    return (
        <Suspense fallback={<div className="p-10 text-white bg-slate-950 h-screen w-screen flex items-center justify-center font-mono">Initializing Debug Sandbox Environment...</div>}>
            <DebugGameplayContent />
        </Suspense>
    );
}
