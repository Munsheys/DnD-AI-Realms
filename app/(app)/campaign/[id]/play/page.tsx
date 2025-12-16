"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import { createStateMachine } from "@/lib/game/stateMachine";
import { PhaseDisplay } from "@/components/game/PhaseDisplay";
import { NarrativeDisplay } from "@/components/game/NarrativeDisplay";
import { ActionPanel } from "@/components/game/ActionPanel";
import { DiceRoller } from "@/components/game/DiceRoller";
import { PartySidebar } from "@/components/game/PartySidebar";
import { PlayerHud } from "@/components/game/PlayerHud";
import {
  GameMessage,
  Phase,
  DiceRoll,
  Character,
  Enemy,
  GameState,
} from "@/lib/types/game";
import { performRoll, requiresRoll } from "@/lib/game/diceEngine";
import { useChat } from "@ai-sdk/react";
import { startCombat, nextCombatTurn } from "@/lib/game/combatLogic";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

// Mock Character Data (Replace with DB fetch later)
const MOCK_CHAR: Character = {
  id: "hero-1",
  userId: "user-1",
  name: "Lyra Swiftfoot",
  race: "Elf",
  class: "Rogue",
  stats: { str: 10, dex: 18, con: 12, int: 14, wis: 13, cha: 16 },
  inventory: [
    {
      id: "dagger-1",
      name: "Dagger",
      type: "weapon",
      equipped: true,
      properties: { damage: "1d4" },
    },
    {
      id: "tools-1",
      name: "Thieves Tools",
      type: "tool",
      equipped: false,
      charges: 5,
      maxCharges: 5,
    },
    {
      id: "potion-1",
      name: "Potion of Healing",
      type: "consumable",
      equipped: false,
      charges: 1,
      maxCharges: 1,
      properties: { effect: "Heals 2d4+2 HP" },
    },
  ],
  hp: 24,
  maxHp: 24,
  conditions: [],
  spellSlots: { current: 3, max: 4 }, // Arcane Trickster logic
};

const MOCK_ENEMY: Enemy = {
  id: "goblin-1",
  name: "Goblin Scout",
  hp: 7,
  maxHp: 7,
  ac: 15,
  stats: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
};

export default function GameplayPage() {
  const params = useParams();
  const campaignId = params.id as string;

  // -- State --
  const machine = useRef(createStateMachine(campaignId, "session-1"));
  const [gameState, setGameState] = useState<GameState>(
    machine.current.getState()
  ); // Sync State
  const [phase, setPhase] = useState<Phase>("INIT");
  const [messages, setMessages] = useState<GameMessage[]>([]);
  const [actionChoices, setActionChoices] = useState<string[]>([]);
  const [activeRoll, setActiveRoll] = useState<DiceRoll | null>(null);
  const [lastRollResult, setLastRollResult] = useState<DiceRoll | null>(null);
  const [isAutoRoll, setIsAutoRoll] = useState(false);

  // Helper to sync state
  const syncState = () => {
    setGameState({ ...machine.current.getState() });
    setPhase(machine.current.getCurrentPhase());
  };

  const [isAiThinking, setIsAiThinking] = useState(false);

  // Input State
  const [inputAction, setInputAction] = useState("");

  const handleItemReference = (name: string) => {
    // Append @ItemName to input
    setInputAction((prev) => (prev ? `${prev} @${name} ` : `@${name} `));
  };

  // Manual AI Message Handler
  const sendMessage = async (
    newMsg: Omit<GameMessage, "id" | "timestamp">,
    mockResponse?: string,
    skipAi?: boolean
  ) => {
    const userMsg: GameMessage = {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      ...newMsg,
    };

    setMessages((prev) => [...prev, userMsg]);

    if (skipAi) return;

    setIsAiThinking(true);

    try {
      // MOCK MODE OVERRIDE
      if (mockResponse) {
        await new Promise((resolve) => setTimeout(resolve, 1500)); // Simulate thinking

        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: mockResponse,
            timestamp: Date.now(),
          },
        ]);

        // Auto-advance loop
        if (machine.current.getState().combat.isActive) {
          handleNextTurn();
        } else {
          transitionToInput();
        }
        return;
      }

      // Prepare history for API (all messages)
      const history = messages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch("/api/chat", {
        method: "POST",
        body: JSON.stringify({
          messages: [
            ...history,
            { role: newMsg.role, content: newMsg.content },
          ],
        }),
      });

      if (!res.ok) throw new Error("API call failed");

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let fullResponse = "";

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          fullResponse += chunk;
        }
      }

      // Parse narration and signals
      const signalDelimiter = "\n__SIGNALS__\n";
      const parts = fullResponse.split(signalDelimiter);
      const aiContent = parts[0] || "[Empty Response]";
      const signalsJson = parts[1] || "{}";

      let signals: { combatTriggered?: boolean; enemies?: any[] } = {};
      try {
        signals = JSON.parse(signalsJson);
      } catch (e) {
        console.warn("Failed to parse signals:", e);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: aiContent,
          timestamp: Date.now(),
        },
      ]);

      // CHANGE #1: Use structured signal instead of keyword detection
      if (
        signals.combatTriggered &&
        !machine.current.getState().combat.isActive
      ) {
        // Use enemies from signal if provided, otherwise fallback to mock
        const enemies = signals.enemies || [MOCK_ENEMY];
        handleStartCombat(enemies);
        return; // Skip normal transition, startCombat handles it
      }

      if (machine.current.getCurrentPhase() === "NARRATION") {
        // If combat is active and it's NOT player's turn, auto-advance
        if (machine.current.getState().combat.isActive) {
          handleNextTurn();
        } else {
          transitionToInput();
        }
      }
    } catch (e) {
      console.error("AI Error:", e);
      setMessages((prev) => [
        ...prev,
        {
          id: "err",
          role: "assistant",
          content: "The DM is silent (Error).",
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsAiThinking(false);
    }
  };

  // -- Combat Logic --
  const handleStartCombat = (enemies?: Enemy[]) => {
    const enemyList = enemies || [MOCK_ENEMY];
    const newState = startCombat(
      machine.current.getState(),
      [MOCK_CHAR],
      enemyList
    );
    // Use public override method to bypass phase checks for INIT -> COMBAT transition
    machine.current.overrideState(newState);

    console.log("DEBUG: Combat State Updated via overrideState", newState);

    syncState();

    // Announce Combat
    setMessages((prev) => [
      ...prev,
      {
        id: "sys-combat",
        role: "system",
        content: `Combat Started! Turn Order: ${newState.turnOrder.join(", ")}`,
        timestamp: Date.now(),
      },
    ]);

    // If it's player's turn, enable UI
    if (newState.activeCharacterId === MOCK_CHAR.id) {
      setPhase("PLAYER_INPUT");
      // HACK: Force machine phase
      machine.current.overrideState({ ...newState, phase: "PLAYER_INPUT" });
      setActionChoices([
        "Attack Melee",
        "Start a Small Talk",
        "Cast Spell",
        "Look Around",
      ]);
    }
  };

  const handleToggleMode = () => {
    const currentState = machine.current.getState();
    const isCombat = currentState.phaseType === "PRIORITY";

    if (isCombat) {
      // Switch to Simultaneous - RESET LOOP
      machine.current.overrideState({
        ...currentState,
        phaseType: "SIMULTANEOUS",
        phase: "PLAYER_INPUT", // Force Input Phase
        activeCharacterId: undefined, // No single active char
        turnOrder: [], // Clear turn order
        combat: { ...currentState.combat, isActive: false },
        pendingActions: {}, // Clear pending
      });

      setPhase("PLAYER_INPUT");

      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant", // DM speaks
          content: `You entered an Inn, an old Innkeeper politely walks over and asked you: "What do you guys need, happy to help, if it means i can earn gold"`,
          timestamp: Date.now(),
        },
      ]);

      // Refresh actions for Simultaneous Mode
      transitionToInput();
    } else {
      // Switch to Combat
      handleStartCombat();
    }
    syncState();
  };

  // World Tension Tracking (Change #6)
  const updateWorldTension = (outcome: "victory" | "defeat" | "flee") => {
    const current = gameState.campaignSeed.worldTension;
    let delta = 0;

    if (outcome === "victory") delta = -5; // Reduce tension
    if (outcome === "defeat") delta = +15; // Major escalation
    if (outcome === "flee") delta = +10; // Moderate escalation

    const newTension = Math.max(0, Math.min(100, current + delta));

    // Update state during STATE_UPDATE phase
    if (machine.current.getCurrentPhase() === "STATE_UPDATE") {
      machine.current.updateState({
        campaignSeed: {
          ...gameState.campaignSeed,
          worldTension: newTension,
        },
      });
      syncState();
    }

    // Inject tension warning into AI context if high
    if (newTension >= 75) {
      sendMessage({
        role: "system",
        content:
          "[TENSION HIGH] The world is on the brink of catastrophe. Escalate encounters.",
      });
    }
  };

  const handleNextTurn = () => {
    const newState = nextCombatTurn(machine.current.getState());
    // HACK: Update state
    machine.current.overrideState(newState);

    // Check if it's now my turn
    if (newState.activeCharacterId === MOCK_CHAR.id) {
      setPhase("PLAYER_INPUT");
      // Force machine phase to Input so Actions work
      machine.current.overrideState({ ...newState, phase: "PLAYER_INPUT" });
      setActionChoices([
        "Attack Melee",
        "Start a Small Talk",
        "Cast Spell",
        "Look Around",
      ]);
    } else {
      setPhase("NARRATION"); // Or some "Waiting" phase
    }

    syncState();
  };

  // -- Game Loop --

  // 1. INIT PHASE
  useEffect(() => {
    if (phase === "INIT") {
      machine.current.transition("NARRATION");
      setPhase("NARRATION");

      const seed = gameState.campaignSeed;
      sendMessage({
        role: "user",
        content: `[SYSTEM] Start the campaign. 
        Player: ${MOCK_CHAR.name} (${MOCK_CHAR.race} ${MOCK_CHAR.class}).
        Inventory: ${MOCK_CHAR.inventory.map((i) => i.name).join(", ")}.
        Location: Tavern in a bustling city.
        
        [CAMPAIGN CONTEXT]
        Theme: ${seed.theme}
        World Tension: ${seed.worldTension}/100
        Known NPCs: ${
          seed.majorNPCs.length > 0
            ? seed.majorNPCs
                .map((n) => `${n.name} (${n.relationship})`)
                .join(", ")
            : "None yet"
        }
        Active Quests: ${
          Object.keys(seed.questFlags).filter((k) => !seed.questFlags[k])
            .length || "None"
        }
        Recent Events: ${
          seed.worldEvents.length > 0
            ? seed.worldEvents.join(", ")
            : "Campaign just started"
        }`,
      });
    }
  }, []);

  // 1.5 Auto-advance Enemy Turns (Mock AI)
  useEffect(() => {
    if (
      phase === "NARRATION" &&
      gameState.combat.isActive &&
      gameState.activeCharacterId !== MOCK_CHAR.id
    ) {
      const activeEnemy = gameState.combat.enemies.find(
        (e) => e.id === gameState.activeCharacterId
      );
      const enemyName = activeEnemy ? activeEnemy.name : "Enemy";

      const timer = setTimeout(() => {
        // Trigger AI narration for enemy turn
        // The AI response callback will then trigger handleNextTurn() again
        sendMessage({
          role: "system",
          content: `[SYSTEM] It is ${enemyName}'s turn. The enemy takes an action against the player. Describe the enemy's attack or action.`,
        });
      }, 2000);

      return () => clearTimeout(timer);
    }
  }, [phase, gameState.combat.isActive, gameState.activeCharacterId]);

  // 2. Transiton to PLAYER_INPUT
  const transitionToInput = async () => {
    machine.current.transition("PLAYER_INPUT");
    setPhase("PLAYER_INPUT");

    // MOCK: Neutral/Innkeeper Choices
    if (machine.current.getState().phaseType === "SIMULTANEOUS") {
      setActionChoices([
        "Ask for Rumors",
        "Order Ale",
        "Rent a Room",
        "Intimidate",
      ]);
      return;
    }

    try {
      const res = await fetch("/api/game/action", {
        method: "POST",
        body: JSON.stringify({
          characterId: MOCK_CHAR.id,
          characterName: MOCK_CHAR.name,
          characterClass: MOCK_CHAR.class,
          characterRace: MOCK_CHAR.race,
          sceneContext: messages[messages.length - 1]?.content || "",
          recentHistory: messages.slice(-3).map((m) => m.content),
          isCombat: machine.current.getState().combat.isActive,
        }),
      });
      const data = await res.json();
      // Limit to 4 choices as requested
      if (data.success) {
        setActionChoices(data.choices.slice(0, 4));
      }
    } catch (e) {
      console.error("Failed to fetch actions", e);
      setActionChoices(["Attack", "Defend", "Hide", "Investigate"].slice(0, 4));
    }
  };

  // 3. Handle Player Action Submission
  const handleAction = async (originalActionText: string) => {
    const isSimultaneous =
      machine.current.getState().phaseType === "SIMULTANEOUS";
    let actionText = originalActionText;

    if (isSimultaneous) {
      // Simulate Ally Action for simultaneous mode demo
      // In a real app, we would wait for other socket events here
      const allyActions = [
        "looks at the ceiling bored",
        "checks their gear",
        "orders a drink",
        "mutters to themselves",
      ];
      const randomAction =
        allyActions[Math.floor(Math.random() * allyActions.length)];
      const allyName = "Thorin"; // Mock Ally

      // "Wait" for others by aggregating immediately for this demo
      actionText = `[SIMULTANEOUS TURN]
      - ${MOCK_CHAR.name}: ${originalActionText}
      - ${allyName} (Ally): ${randomAction}`;

      // Update pending for state consistency (optional but good for tracking)
      const current = machine.current.getState();
      machine.current.overrideState({
        ...current,
        pendingActions: {
          ...current.pendingActions,
          [MOCK_CHAR.id]: originalActionText,
          "ally-1": randomAction,
        },
      });
    }

    sendMessage({ role: "user", content: actionText }, undefined, true);
    machine.current.transition("RESOLUTION");
    setPhase("RESOLUTION");

    // MOCK ANALYSIS (Neutral Mode)
    if (isSimultaneous) {
      const lowerAction = originalActionText.toLowerCase();
      let mockAnalysis = null;

      // 1. Preset Actions
      if (lowerAction.includes("intimidate")) {
        mockAnalysis = { stat: "cha", dc: 13, reason: "Intimidate Innkeeper" };
      } else if (lowerAction.includes("ask for rumors")) {
        // Option 2: Ask for Rumors (Roll)
        mockAnalysis = { stat: "cha", dc: 10, reason: "Gather Information" };
      }
      // 2. Keyword Hacks (Far-fetched actions)
      else if (
        [
          "attack",
          "steal",
          "rob",
          "hit",
          "punch",
          "climb",
          "break",
          "kill",
        ].some((w) => lowerAction.includes(w))
      ) {
        mockAnalysis = { stat: "dex", dc: 12, reason: "Risky Action" };
      }

      if (mockAnalysis) {
        // Trigger Roll
        const statVal =
          MOCK_CHAR.stats[mockAnalysis.stat as keyof typeof MOCK_CHAR.stats] ||
          10;
        const modifier = Math.floor((statVal - 10) / 2);

        // Short delay to simulate "Thinking"
        setTimeout(() => {
          setActiveRoll({
            characterId: MOCK_CHAR.id,
            type: "d20",
            reason: mockAnalysis!.reason,
            modifier: modifier,
            difficultyClass: mockAnalysis!.dc,
          });
        }, 600);
      } else {
        // No Roll -> Proceed directly (Order Ale, Rent Room, Talk, etc.)
        // Delay slightly for flow
        setTimeout(() => {
          proceedWithAction(actionText, true);
        }, 600);
      }
      return;
    }

    try {
      const res = await fetch("/api/game/analyze", {
        method: "POST",
        body: JSON.stringify({
          actionText,
          sceneContext: messages[messages.length - 1]?.content || "",
        }),
      });
      const data = await res.json();
      const analysis = data.analysis;

      if (analysis && analysis.requiresRoll) {
        const statVal =
          MOCK_CHAR.stats[analysis.stat as keyof typeof MOCK_CHAR.stats] || 10;
        const modifier = Math.floor((statVal - 10) / 2);

        setActiveRoll({
          characterId: MOCK_CHAR.id,
          type: "d20",
          reason: analysis.intent,
          modifier: modifier,
          difficultyClass: analysis.difficultyClass || 12,
        });
      } else {
        proceedWithAction(actionText, true);
      }
    } catch (e) {
      proceedWithAction(actionText, true);
    }
  };

  // 4. Handle Roll Completion

  // 4. Handle Roll Completion
  const handleRollComplete = (result: DiceRoll) => {
    setLastRollResult(result);
    setActiveRoll(null);
    const outcome = result.success ? "SUCCESS" : "FAILURE";
    const narrativeInput = `[RULE_ENFORCEMENT] The player rolled ${result.result} (DC ${result.difficultyClass}) for "${result.reason}".
    Result: ${outcome}.
    You MUST narrate this as a ${outcome}. Do not change the outcome.`;

    proceedWithAction(narrativeInput, false, outcome);
  };

  // 5. Send to AI and update State
  const proceedWithAction = (
    text: string,
    isUserAction: boolean,
    outcome?: "SUCCESS" | "FAILURE"
  ) => {
    // Generate Mock Response based on State and Outcome
    let mockResponse = undefined;
    const isCombat = machine.current.getState().phaseType === "PRIORITY";

    // Define Mock Narrations
    const MOCK_SCENARIOS = {
      NEUTRAL: {
        SUCCESS:
          "The Innkeeper nods enthusiastically. 'Excellent! I knew you looked capable.' He reaches under the counter and slides a heavy pouch of gold towards you. 'This should cover your expenses.'",
        FAILURE:
          "The Innkeeper frowns deeply and wipes the counter aggressively. 'I don't think so. I don't deal with amateurs.' He turns his back on you, muttering under his breath.",
        NEUTRAL:
          "The Innkeeper listens quietly, polishing a glass with a rag. 'Is that so? Interesting times we live in.' He glances around the room suspiciously before leaning in closer.",
      },
      COMBAT: {
        SUCCESS:
          "Your attack strikes true! The goblin screeches in pain as your weapon connects, stumbling back and clutching its wound. Black ichor sprays onto the stone floor.",
        FAILURE:
          "You swing wide! The goblin ducks nimbly beneath your attack, cackling at your clumsy attempt. It dances out of reach, mocking you with a toothy grin.",
        NEUTRAL:
          "You assess the battlefield. The goblin is catching its breath, eyeing your weapon warily while looking for an opening in your defenses.",
      },
    };

    const modeKey = isCombat ? "COMBAT" : "NEUTRAL";
    const outcomeKey = outcome || "NEUTRAL";
    // @ts-ignore - indexing flexibility
    mockResponse = MOCK_SCENARIOS[modeKey][outcomeKey];

    if (!isUserAction) {
      // System message (e.g. Roll Result) - Send normally via sendMessage (which triggers mock)
      sendMessage({ role: "user", content: text }, mockResponse);
    } else {
      // User action - Message already shown. We manually trigger the Assistant Mock Response.
      if (mockResponse) {
        setIsAiThinking(true);
        // Simulate thinking strictly inside component
        setTimeout(() => {
          setMessages((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              role: "assistant",
              content: mockResponse || "...", // Fallback
              timestamp: Date.now(),
            },
          ]);
          setIsAiThinking(false);

          // Auto-advance loop
          if (machine.current.getState().combat.isActive) {
            handleNextTurn();
          } else {
            transitionToInput();
          }
        }, 1500);
        return; // async handling handled by timeout
      }
    }

    // Reset Loop
    machine.current.transition("STATE_UPDATE");
    machine.current.transition("CHECK_END");
    machine.current.transition("NARRATION");

    setPhase("NARRATION");
    setActionChoices([]);
  };

  // ...

  return (
    <div className="flex flex-col h-screen w-full bg-slate-950 overflow-hidden">
      {/* Top Bar (Full Width) */}
      <div className="shrink-0 border-b border-slate-900 z-50 relative">
        {/* Mode Toggle */}
        {/* Mode Toggle - Moved left to avoid Exit Button */}
        <div className="absolute top-1/2 -translate-y-1/2 right-48 xl:right-64 flex items-center gap-2 bg-slate-900/90 p-1.5 rounded-full border border-slate-700 shadow-xl z-50">
          <Label
            htmlFor="mode-toggle"
            className={`text-[10px] font-bold cursor-pointer px-1 ${
              gameState.phaseType === "PRIORITY"
                ? "text-rose-400"
                : "text-emerald-400"
            }`}
          >
            {gameState.phaseType === "PRIORITY" ? "COMBAT" : "NEUTRAL"}
          </Label>
          <Switch
            id="mode-toggle"
            checked={gameState.phaseType === "PRIORITY"}
            onCheckedChange={handleToggleMode}
            className="scale-75 data-[state=checked]:bg-rose-600"
          />
        </div>

        <PhaseDisplay
          phase={phase}
          turnOrder={gameState.turnOrder}
          activeCharacterId={gameState.activeCharacterId}
          // Merge char + enemies for display lookup
          characters={[
            MOCK_CHAR,
            ...gameState.combat.enemies.map((e) => ({
              id: e.id,
              userId: "ai",
              name: e.name,
              race: "Goblin", // Placeholder for avatar
              class: "Enemy",
              stats: e.stats,
              inventory: [],
              hp: e.hp,
              maxHp: e.maxHp,
              conditions: [],
            })),
          ]}
        />
      </div>

      {/* Main Layout Columns */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* 1. Left Sidebar (Party) */}
        <PartySidebar
          characters={[MOCK_CHAR]}
          activeCharacterId={MOCK_CHAR.id}
          // Only show turn indicator in Combat (Priority) Mode
          currentTurnId={
            gameState.phaseType === "PRIORITY"
              ? gameState.activeCharacterId
              : undefined
          }
          lastRoll={lastRollResult}
        />

        {/* 2. Center Content Area */}
        <div className="flex-1 flex flex-col h-full min-w-0 relative">
          <div className="flex-1 overflow-hidden relative min-h-0 flex flex-col items-center">
            <NarrativeDisplay messages={messages} isTyping={isAiThinking} />

            {/* Global Auto Roll Toggle */}
            <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 bg-slate-900/80 p-2 rounded-xl border border-slate-700 backdrop-blur pointer-events-auto">
              <Label
                htmlFor="global-auto-roll"
                className="text-[10px] font-bold text-slate-400 cursor-pointer"
              >
                AUTO ROLL
              </Label>
              <Switch
                id="global-auto-roll"
                checked={isAutoRoll}
                onCheckedChange={setIsAutoRoll}
                className="scale-75"
              />
            </div>

            {/* Action Drawer (Floating Bottom) */}
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-full max-w-3xl px-4 z-40 pointer-events-none">
              <div className="pointer-events-auto">
                {activeRoll && (
                  <div className="animate-in slide-in-from-bottom-[100%] duration-700 ease-out">
                    <DiceRoller
                      roll={activeRoll}
                      onComplete={handleRollComplete}
                      isAutoRoll={isAutoRoll}
                      setIsAutoRoll={setIsAutoRoll}
                    />
                  </div>
                )}

                {!activeRoll && phase === "PLAYER_INPUT" && (
                  <div className="bg-slate-900/95 backdrop-blur-xl border border-indigo-400 shadow-[0_0_50px_rgba(79,70,229,0.5)] rounded-2xl p-6 animate-in slide-in-from-bottom-[100%] duration-700 ease-out">
                    <div className="mb-4 flex items-center gap-2">
                      <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest">
                        Your Action
                      </span>
                      <div className="h-px flex-1 bg-indigo-500/30"></div>
                    </div>
                    {actionChoices.length > 0 ? (
                      <ActionPanel
                        phase={phase}
                        choices={actionChoices}
                        onActionSubmit={handleAction}
                        isMyTurn={
                          gameState.phaseType === "SIMULTANEOUS" ||
                          gameState.activeCharacterId === MOCK_CHAR.id
                        }
                        inputValue={inputAction}
                        onInputChange={setInputAction}
                      />
                    ) : (
                      <div className="flex items-center justify-center p-4 text-slate-500 text-sm italic gap-2">
                        <span className="animate-pulse">
                          Thinking of options...
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Right Sidebar (Character Sheet) */}
        <div className="shrink-0 h-full">
          <PlayerHud
            character={MOCK_CHAR}
            onItemReference={handleItemReference}
          />
        </div>
      </div>
    </div>
  );
}
