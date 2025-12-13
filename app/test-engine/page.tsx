"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createStateMachine } from "@/lib/game/stateMachine";
import {
  performRoll,
  requiresRoll,
  getStatModifier,
  calculateInitiative,
} from "@/lib/game/diceEngine";
import { Phase, Character, DiceRoll } from "@/lib/types/game";

export default function GameEngineTest() {
  const [log, setLog] = useState<string[]>([]);
  const [currentPhase, setCurrentPhase] = useState<Phase>("INIT");

  const addLog = (message: string) => {
    setLog((prev) => [
      ...prev,
      `[${new Date().toLocaleTimeString()}] ${message}`,
    ]);
  };

  // Test 1: State Machine Transitions
  const testStateMachine = () => {
    addLog("=== Testing State Machine ===");
    const machine = createStateMachine("test-campaign", "test-session");

    addLog(`Initial phase: ${machine.getCurrentPhase()}`);

    // Valid transition
    const result1 = machine.transition("NARRATION");
    addLog(`INIT → NARRATION: ${result1.success ? "✅ SUCCESS" : "❌ FAILED"}`);

    // Invalid transition (skip phase)
    const result2 = machine.transition("RESOLUTION");
    addLog(
      `NARRATION → RESOLUTION (invalid): ${
        result2.success ? "❌ ALLOWED" : "✅ BLOCKED"
      } - ${result2.error}`
    );

    // Valid chain
    machine.transition("PLAYER_INPUT");
    addLog(`NARRATION → PLAYER_INPUT: ✅`);
    machine.transition("RESOLUTION");
    addLog(`PLAYER_INPUT → RESOLUTION: ✅`);
    machine.transition("STATE_UPDATE");
    addLog(`RESOLUTION → STATE_UPDATE: ✅`);
    machine.transition("CHECK_END");
    addLog(`STATE_UPDATE → CHECK_END: ✅`);
    machine.transition("NARRATION");
    addLog(`CHECK_END → NARRATION (loop): ✅`);

    setCurrentPhase(machine.getCurrentPhase());
  };

  // Test 2: Dice Rolling
  const testDiceEngine = () => {
    addLog("=== Testing Dice Engine ===");

    const testRoll: DiceRoll = {
      characterId: "test-char",
      type: "d20",
      reason: "Attack roll",
      modifier: 5,
      difficultyClass: 15,
    };

    const result = performRoll(testRoll);
    addLog(
      `Roll: d20 + ${result.modifier} = ${result.result} (DC ${result.difficultyClass})`
    );
    addLog(`Result: ${result.success ? "✅ SUCCESS" : "❌ FAILURE"}`);

    // Stat modifier test
    const dexMod = getStatModifier(16);
    addLog(`DEX 16 modifier: ${dexMod >= 0 ? "+" : ""}${dexMod}`);
  };

  // Test 3: Action Detection
  const testActionDetection = () => {
    addLog("=== Testing Action Detection ===");

    const actions = [
      "Attack the goblin with my sword",
      "Sneak past the guards",
      "Cast fireball at the enemies",
      "Persuade the merchant to lower the price",
      "Walk through the door",
    ];

    actions.forEach((action) => {
      const check = requiresRoll(action);
      addLog(`"${action}"`);
      addLog(
        `  → Roll required: ${check.required ? "YES" : "NO"}${
          check.stat ? ` (${check.stat.toUpperCase()})` : ""
        }`
      );
    });
  };

  // Test 4: Initiative Order
  const testInitiative = () => {
    addLog("=== Testing Initiative ===");

    const characters: Array<{ id: string; stats: { dex: number } }> = [
      { id: "fighter", stats: { dex: 10 } },
      { id: "rogue", stats: { dex: 18 } },
      { id: "wizard", stats: { dex: 14 } },
    ];

    const order = calculateInitiative(characters);
    addLog(`Turn order: ${order.join(" → ")}`);
  };

  // Test 5: API Call to /api/game/action
  const testActionAPI = async () => {
    addLog("=== Testing Action Generation API ===");

    try {
      const response = await fetch("/api/game/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterId: "test-123",
          characterName: "Thorin",
          characterClass: "Barbarian",
          characterRace: "Dwarf",
          sceneContext:
            "You stand before a locked iron door. Torchlight flickers on ancient runes.",
          recentHistory: [
            "You defeated the goblin scouts",
            "You found a mysterious key",
          ],
        }),
      });

      const data = await response.json();

      if (data.success) {
        addLog("✅ API Response received:");
        data.choices.forEach((choice: string, i: number) => {
          addLog(`  ${i + 1}. ${choice}`);
        });
      } else {
        addLog(`❌ API Error: ${data.error}`);
      }
    } catch (error) {
      addLog(`❌ Network Error: ${error}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-2xl text-indigo-400">
              🧪 Game Engine Test Suite
            </CardTitle>
            <p className="text-slate-400 text-sm">
              Current Phase:{" "}
              <span className="text-emerald-400 font-mono">{currentPhase}</span>
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <Button
                onClick={testStateMachine}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                Test State Machine
              </Button>
              <Button
                onClick={testDiceEngine}
                className="bg-rose-600 hover:bg-rose-700"
              >
                Test Dice Engine
              </Button>
              <Button
                onClick={testActionDetection}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                Test Action Detection
              </Button>
              <Button
                onClick={testInitiative}
                className="bg-amber-600 hover:bg-amber-700"
              >
                Test Initiative
              </Button>
              <Button
                onClick={testActionAPI}
                className="bg-purple-600 hover:bg-purple-700"
              >
                Test Action API
              </Button>
              <Button
                onClick={() => setLog([])}
                variant="outline"
                className="border-slate-700"
              >
                Clear Log
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-lg">Test Log</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-slate-950 rounded-lg p-4 font-mono text-xs space-y-1 max-h-96 overflow-y-auto">
              {log.length === 0 ? (
                <div className="text-slate-600 italic">
                  Click a test button to start...
                </div>
              ) : (
                log.map((entry, i) => (
                  <div
                    key={i}
                    className={
                      entry.includes("✅")
                        ? "text-emerald-400"
                        : entry.includes("❌")
                        ? "text-rose-400"
                        : entry.includes("===")
                        ? "text-indigo-400 font-bold mt-2"
                        : "text-slate-400"
                    }
                  >
                    {entry}
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
