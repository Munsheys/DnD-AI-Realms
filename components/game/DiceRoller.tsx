"use client";

import { useEffect, useState } from "react";
import { DiceRoll } from "@/lib/types/game";
import { performRoll } from "@/lib/game/diceEngine";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Check, Play } from "lucide-react";

interface DiceRollerProps {
  roll: DiceRoll | null;
  onComplete: (completedRoll: DiceRoll) => void;
  isAutoRoll: boolean;
  setIsAutoRoll: (v: boolean) => void;
}

export function DiceRoller({
  roll,
  onComplete,
  isAutoRoll,
  setIsAutoRoll,
}: DiceRollerProps) {
  const [isRolling, setIsRolling] = useState(false);
  const [displayValue, setDisplayValue] = useState(1);
  const [finalResult, setFinalResult] = useState<DiceRoll | null>(null);
  // Internal isAutoRoll state removed

  // Reset state when a new roll comes in
  useEffect(() => {
    if (roll && !finalResult && !isRolling) {
      if (isAutoRoll) {
        startRoll();
      }
    }
  }, [roll, isAutoRoll]);

  const startRoll = () => {
    if (!roll) return;
    setIsRolling(true);

    // Animation Loop
    let count = 0;
    const interval = setInterval(() => {
      setDisplayValue(Math.floor(Math.random() * 20) + 1);
      count++;
      if (count > 20) {
        clearInterval(interval);
        finishRoll(roll);
      }
    }, 50);
  };

  const finishRoll = (pendingRoll: DiceRoll) => {
    const completed = performRoll(pendingRoll);
    setDisplayValue(completed.result! - completed.modifier);
    setFinalResult(completed);
    setIsRolling(false);

    if (isAutoRoll) {
      setTimeout(() => {
        handleComplete(completed);
      }, 1500);
    }
  };

  const handleComplete = (result: DiceRoll) => {
    setFinalResult(null);
    onComplete(result);
  };

  if (!roll) return null;

  const isCritSuccess = finalResult?.naturalResult === 20;
  const isCritFail = finalResult?.naturalResult === 1;
  const isSuccess = finalResult?.success;

  let borderColor = "border-indigo-500/30";
  let shadowColor = "shadow-xl";
  let bgColor = "bg-slate-900";
  let animationClass = "";

  if (finalResult) {
    if (isCritSuccess) {
      borderColor = "border-amber-400";
      shadowColor = "shadow-[0_0_40px_rgba(251,191,36,0.6)]";
      bgColor = "bg-slate-900/95";
      animationClass = "animate-pulse"; // Gold pulse
    } else if (isCritFail) {
      borderColor = "border-rose-600";
      shadowColor = "shadow-[0_0_40px_rgba(225,29,72,0.6)]";
      bgColor = "bg-rose-950/20";
    } else if (isSuccess) {
      borderColor = "border-emerald-500/60";
      shadowColor = "shadow-[0_0_25px_rgba(16,185,129,0.3)]";
    } else {
      borderColor = "border-rose-500/60";
      shadowColor = "shadow-[0_0_25px_rgba(244,63,94,0.3)]";
    }
  }

  return (
    <Card
      className={`w-full h-full p-6 flex flex-col items-center justify-center relative transition-all duration-500 backdrop-blur-sm
        ${bgColor} ${borderColor} ${shadowColor} ${animationClass}`}
    >
      {/* Auto Toggle */}
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <Label htmlFor="auto-roll" className="text-xs text-slate-400">
          Auto
        </Label>
        <Switch
          id="auto-roll"
          checked={isAutoRoll}
          onCheckedChange={setIsAutoRoll}
          className="scale-75"
        />
      </div>

      <h3
        className={`text-lg font-bold font-serif mb-6 transition-colors ${
          finalResult
            ? isSuccess
              ? "text-emerald-300"
              : "text-rose-300"
            : "text-indigo-300"
        }`}
      >
        {roll.reason}
      </h3>

      <div className="flex items-center gap-8">
        {/* Dice Visualization */}
        <div className="relative w-24 h-24 flex items-center justify-center">
          <div
            className={`
            absolute inset-0 bg-gradient-to-br from-indigo-600 to-purple-800 
            rotate-45 rounded-xl transition-all duration-300
            ${isRolling ? "animate-spin" : "scale-100"}
            ${
              finalResult &&
              (isCritSuccess
                ? "shadow-[0_0_30px_rgba(251,191,36,0.8)] bg-gradient-to-br from-amber-500 to-yellow-600"
                : isCritFail
                ? "shadow-[0_0_30px_rgba(225,29,72,0.8)] bg-gradient-to-br from-red-600 to-rose-800"
                : isSuccess
                ? "shadow-[0_0_20px_rgba(16,185,129,0.5)] bg-gradient-to-br from-emerald-500 to-teal-700"
                : "shadow-[0_0_20px_rgba(244,63,94,0.5)] bg-gradient-to-br from-rose-500 to-red-700")
            }
          `}
          />
          <span
            className={`
            relative text-4xl font-bold text-white z-10 
            ${!isRolling && !finalResult && "animate-pulse"}
            ${isCritSuccess ? "text-amber-100 drop-shadow-md scale-125" : ""}
          `}
          >
            {displayValue}
          </span>
        </div>

        {/* Result Breakdown */}
        {finalResult && (
          <div className="flex flex-col animate-in fade-in slide-in-from-right-4 duration-500">
            <div
              className={`text-2xl font-bold ${
                isCritSuccess
                  ? "text-amber-400 uppercase tracking-widest scale-110 origin-left"
                  : isCritFail
                  ? "text-rose-500 uppercase tracking-widest"
                  : "text-slate-200"
              }`}
            >
              {finalResult.result}
            </div>
            <div className="text-xs text-slate-400">
              {displayValue} (Roll) + {finalResult.modifier} (Mod)
            </div>
            <div
              className={`text-sm font-bold mt-1 uppercase ${
                isCritSuccess
                  ? "text-amber-400 animate-pulse"
                  : isCritFail
                  ? "text-rose-500"
                  : finalResult.success
                  ? "text-emerald-400"
                  : "text-rose-400"
              }`}
            >
              {isCritSuccess
                ? "CRITICAL SUCCESS!"
                : isCritFail
                ? "CRITICAL FAILURE!"
                : finalResult.success
                ? "Success"
                : "Failure"}
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="mt-8 h-10">
        {!isRolling && !finalResult && !isAutoRoll && (
          <Button
            onClick={() => startRoll()}
            className="bg-indigo-600 hover:bg-indigo-500 min-w-[120px]"
          >
            <Play className="w-4 h-4 mr-2" /> Roll
          </Button>
        )}

        {!isRolling && finalResult && !isAutoRoll && (
          <Button
            onClick={() => handleComplete(finalResult)}
            className={`${
              isSuccess
                ? "bg-emerald-600 hover:bg-emerald-500"
                : "bg-rose-600 hover:bg-rose-500"
            } min-w-[120px] transition-colors`}
          >
            <Check className="w-4 h-4 mr-2" /> Continue
          </Button>
        )}

        {(isRolling || (finalResult && isAutoRoll)) && (
          <div className="text-xs text-slate-500 italic">Rolling...</div>
        )}
      </div>
    </Card>
  );
}
