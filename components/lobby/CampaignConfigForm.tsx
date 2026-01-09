"use client";

import { useState } from "react";
import {
  CampaignConfig,
  PersistenceMode,
  AIStrictness,
  CombatDifficulty,
  CampaignTheme,
} from "@/lib/types/lobby";
import { GraphOptions } from "@/lib/game/graphGenerator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface CampaignConfigFormProps {
  defaultConfig?: Partial<CampaignConfig>;
  onSubmit: (config: CampaignConfig) => void;
  isSubmitting?: boolean;
}

export function CampaignConfigForm({
  defaultConfig,
  onSubmit,
  isSubmitting,
}: CampaignConfigFormProps) {
  const [formData, setFormData] = useState<Partial<CampaignConfig>>({
    name: "New Adventure",
    description: "",
    maxPlayers: 4,
    persistenceMode: "CAMPAIGN_BOUND",
    aiStrictness: "FLEXIBLE",
    combatDifficulty: "BALANCED",
    campaignType: "STORY",
    theme: "High Fantasy",
    startingLocation: "The Crossroads Inn",
    worldGenOptions: {
      nodeSpacing: 120,
      distVariance: 0.2,
      pathAvoidanceWidth: 40,
      mainPathNonlinear: true,
      mainPathWobble: 0.5,
      nonlinearRotation: false,
      avoidIntersections: false,
      shortcutChance: 0.3,
      shortcutMaxRange: 4,
    },
    ...defaultConfig,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // In a real app, perform Zod validation here
    onSubmit(formData as CampaignConfig);
  };

  const update = (field: keyof CampaignConfig, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const updateWorldGen = (field: keyof GraphOptions, value: any) => {
    setFormData((prev) => ({
      ...prev,
      worldGenOptions: {
        ...(prev.worldGenOptions || {}),
        [field]: value,
      },
    }));
  };

  return (
    <Card className="w-full max-w-2xl bg-slate-900 border-slate-800 text-slate-200">
      <CardHeader>
        <CardTitle className="text-2xl text-indigo-400">
          Campaign Configuration
        </CardTitle>
        <CardDescription>
          Configure the rules and tone for your new adventure.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Meta */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Campaign Name</Label>
              <Input
                required
                value={formData.name}
                onChange={(e) => update("name", e.target.value)}
                className="bg-slate-950 border-slate-700"
                placeholder="The dark tower..."
              />
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => update("description", e.target.value)}
                className="bg-slate-950 border-slate-700 min-h-[80px]"
                placeholder="A brief summary for your players..."
              />
            </div>
          </div>

          <div className="h-px bg-slate-800" />

          {/* Section 2: Core Rules */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Persistence Rules</Label>
              <select
                value={formData.persistenceMode}
                onChange={(e) =>
                  update("persistenceMode", e.target.value as PersistenceMode)
                }
                className="flex h-10 w-full items-center justify-between rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-50 text-slate-200"
              >
                <option value="CAMPAIGN_BOUND">
                  Campaign Bound (Fresh Start)
                </option>
                <option value="ALLOW_IMPORTS">Allow Character Imports</option>
              </select>
              <p className="text-[10px] text-slate-500">
                {formData.persistenceMode === "CAMPAIGN_BOUND"
                  ? "Characters are created specifically for this campaign."
                  : "Players can import existing characters from their library."}
              </p>
            </div>

            <div className="space-y-2">
              <Label>Max Players</Label>
              <select
                value={String(formData.maxPlayers)}
                onChange={(e) => update("maxPlayers", parseInt(e.target.value))}
                className="flex h-10 w-full items-center justify-between rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-50 text-slate-200"
              >
                {[1, 2, 3, 4, 5, 6].map((num) => (
                  <option key={num} value={String(num)}>
                    {num} Players
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="h-px bg-slate-800" />

          {/* Section 3: Gameplay & AI */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Combat Difficulty</Label>
              <select
                value={formData.combatDifficulty}
                onChange={(e) => update("combatDifficulty", e.target.value)}
                className="flex h-10 w-full items-center justify-between rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-50 text-slate-200"
              >
                <option value="STORY">Story (Focus on Narrative)</option>
                <option value="BALANCED">Balanced (Standard 5e)</option>
                <option value="DEADLY">Deadly (Tactical Challenge)</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label>AI Ruling Style</Label>
              <select
                value={formData.aiStrictness}
                onChange={(e) => update("aiStrictness", e.target.value)}
                className="flex h-10 w-full items-center justify-between rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-50 text-slate-200"
              >
                <option value="FLEXIBLE">Flexible (Rule of Cool)</option>
                <option value="STRICT_RAW">Strict (Rules as Written)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>World Theme</Label>
            <select
              value={formData.theme}
              onChange={(e) => update("theme", e.target.value)}
              className="flex h-10 w-full items-center justify-between rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-50 text-slate-200"
            >
              <option value="High Fantasy">High Fantasy</option>
              <option value="Dark Fantasy">Dark Fantasy</option>
              <option value="Sci-Fi">Sci-Fi</option>
              <option value="Cyberpunk">Cyberpunk</option>
              <option value="Horror">Horror</option>
            </select>
          </div>

          <div className="h-px bg-slate-800" />

          {/* Section 4: World Generation */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400">World Generation</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <Label className="text-xs">Path Clearance</Label>
                    <span className="text-xs font-mono text-indigo-400">{formData.worldGenOptions?.pathAvoidanceWidth}px</span>
                  </div>
                  <Slider 
                    value={[formData.worldGenOptions?.pathAvoidanceWidth || 40]}
                    min={0} max={150} step={5}
                    onValueChange={([val]) => updateWorldGen("pathAvoidanceWidth", val)}
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between">
                    <Label className="text-xs">Node Spacing</Label>
                    <span className="text-xs font-mono text-indigo-400">{formData.worldGenOptions?.nodeSpacing}px</span>
                  </div>
                  <Slider 
                    value={[formData.worldGenOptions?.nodeSpacing || 120]}
                    min={50} max={300} step={10}
                    onValueChange={([val]) => updateWorldGen("nodeSpacing", val)}
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Natural Curvature (Wobble)</Label>
                  <Switch 
                    checked={formData.worldGenOptions?.mainPathNonlinear}
                    onCheckedChange={(val) => updateWorldGen("mainPathNonlinear", val)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <Label className="text-xs">Avoid Intersections</Label>
                  <Switch 
                    checked={formData.worldGenOptions?.avoidIntersections}
                    onCheckedChange={(val) => updateWorldGen("avoidIntersections", val)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <Label className="text-xs">Branch Non-linear</Label>
                  <Switch 
                    checked={formData.worldGenOptions?.nonlinearRotation}
                    onCheckedChange={(val) => updateWorldGen("nonlinearRotation", val)}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4">
            <Button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 font-bold"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Applying..." : "Apply Settings"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
