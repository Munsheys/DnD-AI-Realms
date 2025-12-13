"use client";

import { useChat } from "@ai-sdk/react";
import { useRef, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useUser } from "@clerk/nextjs";
import { Send, User, Bot, Dna, Shield } from "lucide-react";

export function GameSession() {
  const { user, isLoaded } = useUser();
  const isGuest = isLoaded && !user;
  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    append,
    setInput,
    isLoading,
  } = useChat({
    api: "/api/chat",
  } as any) as any;
  const bottomRef = useRef<HTMLDivElement>(null);
  const [choices, setChoices] = useState<string[]>([]);

  // Custom submit handler to clear choices
  const onSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim()) return;
    setChoices([]); // Clear choices on new input
    handleSubmit(e);
  };

  const handleChoice = (choiceText: string) => {
    setChoices([]);
    append({ role: "user", content: choiceText });
  };

  // Auto scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]); // Scroll on loading state change too (typing indicator)

  // Parse choices from the last message
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage?.role === "assistant" && !isLoading) {
      // Regex to find <CHOICE_X>...</CHOICE_X>
      const matches = [];
      for (let i = 1; i <= 4; i++) {
        const regex = new RegExp(`<CHOICE_${i}>(.*?)</CHOICE_${i}>`, "s");
        // @ts-ignore
        const match = lastMessage.content.match(regex);
        if (match) matches.push(match[1].trim());
      }
      if (matches.length > 0) setChoices(matches);
    }
  }, [messages, isLoading]);

  // Helper to remove choice tags from display
  const cleanContent = (content: string) => {
    let clean = content;
    for (let i = 1; i <= 4; i++) {
      clean = clean.replace(
        new RegExp(`<CHOICE_${i}>.*?</CHOICE_${i}>`, "gs"),
        ""
      );
    }
    return clean.trim();
  };

  return (
    <div className="flex flex-col h-full max-w-5xl mx-auto p-4 gap-4">
      {/* Header */}
      <header className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-900/80 rounded-t-lg backdrop-blur-sm">
        <h1 className="text-xl font-bold text-indigo-400 flex items-center gap-2">
          <Dna className="w-6 h-6" />
          Dungeon Master AI
        </h1>
        <div className="flex items-center gap-3">
          {isGuest && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-900/30 border border-amber-500/30 text-amber-400 text-xs font-mono">
              <Shield className="w-3 h-3" /> GUEST MODE
            </div>
          )}
          <div className="text-xs text-slate-500 font-mono">
            SESSION: ACTIVE
          </div>
        </div>
      </header>

      {/* Chat Area */}
      <ScrollArea className="flex-1 rounded-b-lg border border-slate-800 bg-slate-950/50 p-4 shadow-inner">
        <div className="space-y-6 pb-4">
          {messages.length === 0 && (
            <div className="text-center text-slate-500 mt-20 italic">
              <p className="mb-4">The tales are yet to be written.</p>
              <Button
                onClick={() =>
                  append({ role: "user", content: "Start the adventure" })
                }
                variant="ghost"
                className="text-indigo-400 hover:text-indigo-300 hover:bg-indigo-900/20"
              >
                Begin Adventure
              </Button>
            </div>
          )}
          {messages.map((m: any) => (
            <div
              key={m.id}
              className={`flex gap-4 ${
                m.role === "user" ? "flex-row-reverse" : ""
              }`}
            >
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border shadow-lg ${
                  m.role === "user"
                    ? "bg-indigo-900 border-indigo-500/50"
                    : "bg-rose-900 border-rose-500/50"
                }`}
              >
                {m.role === "user" ? (
                  <User size={20} className="text-indigo-200" />
                ) : (
                  <Bot size={20} className="text-rose-200" />
                )}
              </div>
              <div
                className={`flex-1 rounded-lg p-4 text-sm leading-relaxed shadow-md ${
                  m.role === "user"
                    ? "bg-indigo-950/40 border border-indigo-500/20 text-indigo-100"
                    : "bg-slate-900/80 border border-slate-700/50 text-slate-300"
                }`}
              >
                {m.role === "user" && (
                  <div className="text-xs text-indigo-400/50 mb-1 font-mono uppercase">
                    {user ? user.firstName || "Player" : "Guest"}
                  </div>
                )}
                <div className="prose prose-invert max-w-none prose-p:my-1 prose-headings:text-slate-200 prose-strong:text-indigo-300">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {m.role === "assistant" && !isLoading
                      ? cleanContent(m.content)
                      : m.content}
                  </ReactMarkdown>
                </div>
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex gap-4">
              <div className="w-10 h-10 rounded-full bg-rose-900/50 border border-rose-500/30 flex items-center justify-center animate-pulse">
                <Bot size={20} className="text-rose-200/50" />
              </div>
              <div className="text-slate-500 text-sm mt-2 italic flex items-center gap-2">
                <span className="w-1 h-1 bg-slate-500 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                <span className="w-1 h-1 bg-slate-500 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                <span className="w-1 h-1 bg-slate-500 rounded-full animate-bounce"></span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      {/* Choice Panel */}
      {choices.length > 0 && !isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-in slide-in-from-bottom-2 fade-in duration-500">
          {choices.map((choice, i) => (
            <Button
              key={i}
              variant="outline"
              className="h-auto py-4 px-5 justify-start text-left border-indigo-500/30 hover:bg-indigo-600/20 hover:text-indigo-200 hover:border-indigo-400/50 whitespace-normal transition-all bg-slate-900/50"
              onClick={() => handleChoice(choice)}
            >
              <span className="mr-3 font-bold text-indigo-400 text-lg">
                {i + 1}.
              </span>
              <span className="text-slate-300">{choice}</span>
            </Button>
          ))}
        </div>
      )}

      {/* Input Area */}
      <form
        onSubmit={onSubmit}
        className="flex gap-2 relative bg-slate-900/50 p-2 rounded-lg border border-slate-800"
      >
        <Input
          value={input}
          onChange={handleInputChange}
          placeholder="Describe your action..."
          className="flex-1 bg-transparent border-none focus-visible:ring-0 text-slate-200 placeholder:text-slate-600 h-12"
          disabled={isLoading}
        />
        <Button
          type="submit"
          disabled={isLoading || !input}
          className="h-12 w-12 rounded-lg bg-indigo-600 hover:bg-indigo-500 transition-colors"
        >
          <Send size={20} />
        </Button>
      </form>
    </div>
  );
}
