"use client";

import { useState, useEffect } from "react";
import { SceneMap } from "@/components/game/SceneMap";
import { generateSceneGraph, GraphOptions } from "@/lib/game/graphGenerator";
import { WorldEntity, isLocationEntity } from "@/lib/types/entity";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Map, Settings2, RefreshCw, Wand2, Info, Menu, Crosshair, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

interface SidebarContentProps {
  options: GraphOptions;
  setOptions: React.Dispatch<React.SetStateAction<GraphOptions>>;
  entities: Record<string, WorldEntity>;
  activeRoomId: string | null;
  setActiveRoomId: (id: string | null) => void;
  setCenterKey: React.Dispatch<React.SetStateAction<number>>;
  regenerate: () => void;
  lengthOptions: readonly string[];
  fogOfWar: boolean;
  setFogOfWar: (value: boolean) => void;
  simulationActive: boolean;
  startSimulation: () => void;
  resetSimulation: () => void;
  visitedScenes: Set<string>;
  traveledConnections: Set<string>;
}

const SidebarContent = ({ 
  options, 
  setOptions, 
  entities, 
  activeRoomId, 
  setActiveRoomId, 
  setCenterKey, 
  regenerate,
  lengthOptions,
  fogOfWar,
  setFogOfWar,
  simulationActive,
  startSimulation,
  resetSimulation,
  visitedScenes,
  traveledConnections
}: SidebarContentProps) => {
  return (
    <div className="flex flex-col h-full bg-slate-900/50 border-r border-slate-800">
      <div className="p-4 lg:p-6 border-b border-slate-800 bg-slate-950/50 flex items-center justify-between">
        <div>
          <h1 className="text-sm lg:text-lg font-black uppercase tracking-[0.2em] text-indigo-400 flex items-center gap-3">
            <Wand2 className="w-5 h-5 hidden sm:block" /> Architect
          </h1>
          <p className="text-[9px] lg:text-[10px] text-slate-500 mt-0.5 font-medium tracking-wide">
            REALM GENERATION
          </p>
        </div>
        <Link href="/dashboard">
          <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-white">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto p-4 lg:p-5 scrollbar-thin">
        {/* Two Column Layout */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 lg:gap-6">
          {/* Left Column - Layout */}
          <div className="space-y-3 lg:space-y-4">
          <h2 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] border-l-2 border-indigo-500 pl-3">Layout</h2>
          
          <section className="space-y-3 lg:space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Campaign Length</label>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {lengthOptions.map((length) => (
                <Button
                  key={length}
                  variant="ghost"
                  size="sm"
                  onClick={() => setOptions(prev => ({ ...prev, campaignLength: length as any }))}
                  className={cn(
                    "text-[9px] h-7 px-2 border border-slate-800 transition-all duration-300",
                    options.campaignLength === length 
                      ? "bg-indigo-500/10 border-indigo-500/50 text-indigo-400" 
                      : "text-slate-500 hover:border-slate-700 hover:text-slate-300"
                  )}
                >
                  {length}
                </Button>
              ))}
            </div>
            <p className="text-[8px] text-slate-500 italic mt-2 font-medium">Determines the size of the main path with seeded randomness.</p>
          </section>

          <section className="space-y-3 pt-1">
            <h3 className="text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <Settings2 className="w-3 h-3 text-slate-500" /> Length Definitions
            </h3>
            <div className="grid grid-cols-1 gap-2 border border-slate-800/50 rounded-lg p-2 bg-slate-950/20">
              {lengthOptions.map(length => (
                <div key={length} className="flex items-center justify-between gap-4">
                  <span className="text-[9px] text-slate-500 font-bold min-w-[70px]">{length}</span>
                  <div className="flex items-center gap-2 flex-1">
                    <div className="flex flex-col gap-0.5 flex-1">
                      <span className="text-[7px] uppercase font-bold text-slate-600">Base</span>
                      <Input 
                        value={options.campaignLengthConfig?.[length].base} 
                        type="number"
                        onChange={(e) => {
                          const val = parseInt(e.target.value);
                          if (!isNaN(val)) {
                            setOptions(prev => ({
                              ...prev,
                              campaignLengthConfig: {
                                ...prev.campaignLengthConfig!,
                                [length]: { ...prev.campaignLengthConfig![length], base: val }
                              }
                            }));
                          }
                        }}
                        className="h-6 text-[9px] px-1.5 font-mono bg-slate-950 border-slate-800"
                      />
                    </div>
                    <div className="flex flex-col gap-0.5 flex-1">
                      <span className="text-[7px] uppercase font-bold text-slate-600">± Var</span>
                      <Input 
                        value={options.campaignLengthConfig?.[length].var} 
                        type="number"
                        onChange={(e) => {
                          const val = parseInt(e.target.value);
                          if (!isNaN(val)) {
                            setOptions(prev => ({
                              ...prev,
                              campaignLengthConfig: {
                                ...prev.campaignLengthConfig!,
                                [length]: { ...prev.campaignLengthConfig![length], var: val }
                              }
                            }));
                          }
                        }}
                        className="h-6 text-[9px] px-1.5 font-mono bg-slate-950 border-slate-800"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3 lg:space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Max Branch Depth</label>
              <span className="text-[10px] lg:text-xs font-mono text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded">{options.maxBranchDepth}</span>
            </div>
            <Slider 
              value={[options.maxBranchDepth]} 
              min={1} max={10} step={1}
              onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, maxBranchDepth: val }))}
            />
          </section>

          {/* Path Momentum Group */}
          <div className="space-y-4 pt-2 border-t border-slate-800/50">
            <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-2 border-l border-sky-500/50">Path Momentum</h3>
            
            <section className="space-y-3 lg:space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Branch Continue %</label>
                <span className="text-[10px] lg:text-xs font-mono text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded">{Math.round((options.branchContinueChance || 0) * 100)}%</span>
              </div>
              <Slider 
                value={[(options.branchContinueChance || 0) * 100]} 
                min={0} max={100} step={5}
                onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, branchContinueChance: val / 100 }))}
              />
              <p className="text-[8px] text-slate-500 italic font-medium">Chance for an existing branch to grow deeper.</p>
            </section>

            <section className="space-y-3 lg:space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Continue Decay %</label>
                <span className="text-[10px] lg:text-xs font-mono text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded">{Math.round((options.branchContinueDecay || 0) * 100)}%</span>
              </div>
              <Slider 
                value={[(options.branchContinueDecay || 0) * 100]} 
                min={0} max={25} step={1}
                onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, branchContinueDecay: val / 100 }))}
              />
              <p className="text-[8px] text-slate-500 italic font-medium">Reduces momentum for every node deep the branch goes.</p>
            </section>
          </div>

          {/* Forking Logic Group */}
          <div className="space-y-4 pt-4 border-t border-slate-800/50">
            <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-2 border-l border-rose-500/50">Forking Logic</h3>

            <section className="space-y-3 lg:space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Spine Branch %</label>
                <span className="text-[10px] lg:text-xs font-mono text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded">{Math.round((options.mainPathBranchChance || 0) * 100)}%</span>
              </div>
              <Slider 
                value={[(options.mainPathBranchChance || 0) * 100]} 
                min={0} max={100} step={5}
                onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, mainPathBranchChance: val / 100 }))}
              />
              <p className="text-[8px] text-slate-500 italic font-medium">Chance for a Spine node to sprout a new side-path.</p>
            </section>

            <section className="space-y-3 lg:space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Branch Fork %</label>
                <span className="text-[10px] lg:text-xs font-mono text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded">{Math.round((options.branchForkChance || 0) * 100)}%</span>
              </div>
              <Slider 
                value={[(options.branchForkChance || 0) * 100]} 
                min={0} max={100} step={5}
                onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, branchForkChance: val / 100 }))}
              />
              <p className="text-[8px] text-slate-500 italic font-medium">Chance for a branch node to split into sub-paths.</p>
            </section>

            <section className="space-y-3 lg:space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Multiplicity (Max Sprouts)</label>
                <span className="text-[10px] lg:text-xs font-mono text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded">x{options.maxSprouts}</span>
              </div>
              <Slider 
                value={[options.maxSprouts || 1]} 
                min={1} max={5} step={1}
                onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, maxSprouts: val }))}
              />
              <p className="text-[8px] text-slate-500 italic font-medium">Global limit on how many paths can sprout from one node (limited by decay).</p>
            </section>
          </div>

          {/* Spatial Layout Group */}
          <div className="space-y-4 pt-4 border-t border-slate-800/50">
            <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-2 border-l border-amber-500/50">Spatial Layout</h3>

            <section className="space-y-3 lg:space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Node Spacing</label>
                <span className="text-[10px] lg:text-xs font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">{options.nodeSpacing}px</span>
              </div>
              <Slider 
                value={[options.nodeSpacing || 100]} 
                min={50} max={300} step={10}
                onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, nodeSpacing: val }))}
              />
              <p className="text-[8px] text-slate-500 italic font-medium">Minimum pixel distance between node centers.</p>
            </section>

            <section className="space-y-3 lg:space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Dist Variance</label>
                <span className="text-[10px] lg:text-xs font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">{Math.round((options.distVariance || 0) * 100)}%</span>
              </div>
              <Slider 
                value={[(options.distVariance || 0) * 100]} 
                min={0} max={100} step={5}
                onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, distVariance: val / 100 }))}
              />
              <p className="text-[8px] text-slate-500 italic font-medium">Randomness added to path lengths.</p>
            </section>

            <div className="flex items-center justify-between pt-1">
              <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Branch Non-linear</label>
              <Switch 
                checked={options.nonlinearRotation || false}
                onCheckedChange={(val: boolean) => setOptions(prev => ({ ...prev, nonlinearRotation: val }))}
              />
            </div>

            <div className="flex items-stretch flex-col gap-2 pt-1 border-t border-slate-800/30">
              <div className="flex items-center justify-between">
                <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Main Path Non-linear</label>
                <Switch 
                  checked={options.mainPathNonlinear ?? true}
                  onCheckedChange={(val: boolean) => setOptions(prev => ({ ...prev, mainPathNonlinear: val }))}
                />
              </div>
              {options.mainPathNonlinear !== false && (
                <div className="space-y-2 mt-1 px-1">
                   <div className="flex items-center justify-between">
                    <span className="text-[8px] uppercase font-bold text-slate-500">Wobble Intensity</span>
                    <span className="text-[9px] font-mono text-amber-500">{(options.mainPathWobble || 0).toFixed(2)} rad</span>
                  </div>
                  <Slider 
                    value={[(options.mainPathWobble || 0) * 100]} 
                    min={0} max={150} step={5}
                    onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, mainPathWobble: val / 100 }))}
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Avoid Intersections</label>
              <Switch 
                checked={options.avoidIntersections || false}
                onCheckedChange={(val: boolean) => setOptions(prev => ({ ...prev, avoidIntersections: val }))}
              />
            </div>

            <section className="space-y-3 lg:space-y-4 pt-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Path Clearance (Width)</label>
                <span className="text-[10px] lg:text-xs font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">{options.pathAvoidanceWidth}px</span>
              </div>
              <Slider 
                value={[options.pathAvoidanceWidth || 40]} 
                min={0} max={150} step={5}
                onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, pathAvoidanceWidth: val }))}
              />
              <p className="text-[8px] text-slate-500 italic font-medium">Extra space nodes must keep away from existing path lines.</p>
            </section>
          </div>
          
          {/* Shortcut Logic Group */}
          <div className="space-y-4 pt-4 border-t border-slate-800/50">
            <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-2 border-l border-emerald-500/50">Shortcut Logic</h3>

            <section className="space-y-3 lg:space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Shortcut Chance %</label>
                <span className="text-[10px] lg:text-xs font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">{Math.round((options.shortcutChance || 0) * 100)}%</span>
              </div>
              <Slider 
                value={[(options.shortcutChance || 0) * 100]} 
                min={0} max={100} step={5}
                onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, shortcutChance: val / 100 }))}
              />
              <p className="text-[8px] text-slate-500 italic font-medium">Chance to create cross-connections between distant paths.</p>
            </section>

            <section className="space-y-3 lg:space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Shortcut Decay %</label>
                <span className="text-[10px] lg:text-xs font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">{Math.round((options.shortcutDecay || 0) * 100)}%</span>
              </div>
              <Slider 
                value={[(options.shortcutDecay || 0) * 100]} 
                min={0} max={50} step={1}
                onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, shortcutDecay: val / 100 }))}
              />
            </section>

            <section className="space-y-3 lg:space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Max Range (Steps)</label>
                <span className="text-[10px] lg:text-xs font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">{options.shortcutMaxRange} nodes</span>
              </div>
              <Slider 
                value={[options.shortcutMaxRange || 1]} 
                min={2} max={10} step={1}
                onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, shortcutMaxRange: val }))}
              />
              <p className="text-[8px] text-slate-500 italic font-medium">How many hops away nodes can be to qualify for a shortcut.</p>
            </section>
          </div>

          {/* World Fate Group */}
          <div className="space-y-4 pt-4 border-t border-slate-800/50">
            <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-2 border-l border-purple-500/50">World Fate</h3>

            <section className="space-y-3 lg:space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Global Tension Scale</label>
                <span className="text-[10px] lg:text-xs font-mono text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded">x{options.globalTensionScale?.toFixed(1)}</span>
              </div>
              <Slider 
                value={[(options.globalTensionScale || 1.0) * 10]} 
                min={5} max={30} step={1}
                onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, globalTensionScale: val / 10 }))}
              />
              <p className="text-[8px] text-slate-500 italic font-medium">Difficulty multiplier for the entire realm.</p>
            </section>
          </div>

          <section className="space-y-3 lg:space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Realm Seed</label>
            </div>
            <div className="flex gap-2">
              <Input 
                value={options.seed}
                onChange={(e) => {
                  const val = parseInt(e.target.value);
                  if (!isNaN(val)) setOptions(prev => ({ ...prev, seed: val }));
                }}
                className="h-8 text-[10px] font-mono bg-slate-950/50 border-slate-800 text-indigo-400 focus:border-indigo-500/50"
              />
              <Button 
                 variant="outline" 
                 size="icon" 
                 className="h-8 w-8 shrink-0 border-slate-800 text-slate-500 hover:text-indigo-400 hover:border-indigo-500/30"
                 onClick={regenerate}
                 title="Randomize Seed"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </section>
          </div>

          {/* Right Column - Difficulty & Simulation */}
          <div className="space-y-4 lg:space-y-5">
            {/* Gameplay Section */}
            <div className="space-y-3 lg:space-y-4">
          <h2 className="text-[10px] font-black text-amber-500 uppercase tracking-[0.2em] border-l-2 border-amber-500 pl-3">Difficulty</h2>

          <section className="space-y-3 lg:space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Global Danger Scale</label>
              <span className="text-[10px] lg:text-xs font-mono text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded">x{options.dangerScale?.toFixed(1)}</span>
            </div>
            <Slider 
              value={[(options.dangerScale || 1.0) * 10]} 
              min={5} max={30} step={1}
              onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, dangerScale: val / 10 }))}
            />
          </section>

          <section className="space-y-3 lg:space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Side Path Risk</label>
              <span className="text-[10px] lg:text-xs font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">{Math.round((options.sidePathRiskModifier || 1.0) * 100)}%</span>
            </div>
            <Slider 
              value={[(options.sidePathRiskModifier || 1.0) * 100]} 
              min={20} max={200} step={10}
              onValueChange={([val]: number[]) => setOptions(prev => ({ ...prev, sidePathRiskModifier: val / 100 }))}
            />
          </section>
            </div>

            <div className="h-px bg-slate-800/50" />

            {/* Simulation Section */}
            <div className="space-y-3 lg:space-y-4">
          <h2 className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.2em] border-l-2 border-emerald-500 pl-3">Player Simulation</h2>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-[10px] lg:text-xs font-bold uppercase tracking-widest text-slate-400">Fog of War</label>
              <button
                onClick={() => setFogOfWar(!fogOfWar)}
                className={cn(
                  "relative inline-flex h-5 w-9 items-center rounded-full transition-colors",
                  fogOfWar ? "bg-emerald-500" : "bg-slate-700"
                )}
              >
                <span
                  className={cn(
                    "inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform",
                    fogOfWar ? "translate-x-5" : "translate-x-0.5"
                  )}
                />
              </button>
            </div>
            <p className="text-[8px] text-slate-500 italic font-medium">
              {fogOfWar ? "Only visited scenes and connected paths are visible" : "All scenes are visible"}
            </p>
          </section>

          <section className="space-y-2">
            <div className="text-[9px] text-slate-400 font-mono">
              <div className="flex justify-between">
                <span>Visited Scenes:</span>
                <span className="text-emerald-400">{visitedScenes.size}</span>
              </div>
              <div className="flex justify-between mt-1">
                <span>Total Scenes:</span>
                <span className="text-indigo-400">{Object.values(entities).filter(e => isLocationEntity(e)).length}</span>
              </div>
            </div>
          </section>

          <section className="space-y-2">
            {!simulationActive ? (
              <Button
                onClick={startSimulation}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase tracking-widest text-[10px] h-9"
              >
                Start Simulation
              </Button>
            ) : (
              <Button
                onClick={resetSimulation}
                variant="outline"
                className="w-full border-slate-700 hover:border-emerald-500/50 text-slate-400 hover:text-emerald-400 font-bold uppercase tracking-widest text-[10px] h-9"
              >
                Reset Simulation
              </Button>
            )}
          </section>
            </div>
          </div>
        </div>
      </div>

      <div className="p-3 lg:p-4 bg-slate-950/50 border-t border-slate-800 space-y-2">
        <Button 
          variant="outline"
          className="w-full border-slate-700 hover:border-indigo-500/50 text-slate-400 hover:text-indigo-400 text-[10px] uppercase font-bold h-10 transition-all"
          onClick={() => {
            setCenterKey(prev => prev + 1);
            const firstId = Object.keys(entities)[0];
            if (firstId && !activeRoomId) setActiveRoomId(firstId);
          }}
        >
          <Crosshair className="mr-2 h-3.5 w-3.5" /> Center View
        </Button>
        <Button 
          className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold uppercase tracking-widest text-[10px] h-11 shadow-[0_0_20px_rgba(79,70,229,0.3)] transition-all hover:scale-[1.02] active:scale-[0.98]"
          onClick={regenerate}
        >
          <RefreshCw className="mr-2 h-4 w-4" /> Regenerate Realm
        </Button>
      </div>
    </div>
  );
};

export default function MapTesterPage() {
  const [options, setOptions] = useState<GraphOptions>({
    theme: "Dungeon",
    difficulty: "Balanced",
    campaignLength: "Short-Medium",
    maxBranchDepth: 4,
    branchContinueChance: 0.8,
    branchContinueDecay: 0.1,
    mainPathBranchChance: 0.4,
    mainPathBranchDecay: 0.1,
    branchForkDecay: 0.05,
    nodeSpacing: 150,
    distVariance: 0.2,
    nonlinearRotation: false,
    mainPathNonlinear: true,
    mainPathWobble: 0.5,
    avoidIntersections: false,
    pathAvoidanceWidth: 40,
    globalTensionScale: 1.0,
    shortcutChance: 0.3,
    shortcutDecay: 0.1,
    shortcutMaxRange: 4,
    maxSprouts: 3,
    dangerScale: 1.0,
    sidePathRiskModifier: 0.8,
    seed: 123456,
    campaignLengthConfig: {
      "Short": { base: 10, var: 4 },
      "Short-Medium": { base: 20, var: 6 },
      "Medium": { base: 30, var: 8 },
      "Long-Medium": { base: 45, var: 10 },
      "Long": { base: 60, var: 12 }
    }
  });

  const [entities, setEntities] = useState<Record<string, WorldEntity>>({});
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [centerKey, setCenterKey] = useState(0);
  const [mounted, setMounted] = useState(false);
  
  // Player simulation state
  const [fogOfWar, setFogOfWar] = useState(false);
  const [visitedScenes, setVisitedScenes] = useState<Set<string>>(new Set());
  const [traveledConnections, setTraveledConnections] = useState<Set<string>>(new Set());
  const [simulationActive, setSimulationActive] = useState(false);

  // Helper to create connection key (sorted to ensure consistency)
  const getConnectionKey = (nodeA: string, nodeB: string) => {
    return [nodeA, nodeB].sort().join('->');
  };

  // Resizable sidebar state
  const [sidebarWidth, setSidebarWidth] = useState(600); // Default 600px
  const [isResizing, setIsResizing] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle sidebar resize
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = e.clientX;
      // Constrain between 400px and 80% of window width
      const maxWidth = window.innerWidth * 0.8;
      setSidebarWidth(Math.min(Math.max(400, newWidth), maxWidth));
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'ew-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing]);

  useEffect(() => {
    const graph = generateSceneGraph(options);
    setEntities(graph);
    
    // Auto-select first room
    const firstId = Object.keys(graph)[0];
    if (firstId) setActiveRoomId(firstId);
  }, [options]);

  const regenerate = () => {
    setOptions(prev => ({ ...prev, seed: Math.floor(Math.random() * 1000000) }));
    resetSimulation();
  };

  const resetSimulation = () => {
    setVisitedScenes(new Set());
    setTraveledConnections(new Set());
    setSimulationActive(false);
    setFogOfWar(false);
    // Reset to starting scene
    const startingScene = Object.values(entities).find(e => 
      isLocationEntity(e) && e.data.pathDepth === 0
    );
    if (startingScene) {
      setActiveRoomId(startingScene.id);
      setVisitedScenes(new Set([startingScene.id]));
    }
  };

  const startSimulation = () => {
    setSimulationActive(true);
    const startingScene = Object.values(entities).find(e => 
      isLocationEntity(e) && e.data.pathDepth === 0
    );
    if (startingScene) {
      setActiveRoomId(startingScene.id);
      setVisitedScenes(new Set([startingScene.id]));
    }
  };

  const handleNodeClick = (nodeId: string) => {
    if (simulationActive && fogOfWar) {
      // Only allow clicking on connected nodes when fog of war is active
      const currentNode = activeRoomId ? entities[activeRoomId] : null;
      if (currentNode && isLocationEntity(currentNode)) {
        const connectedIds = currentNode.data.connectedLocationIds;
        if (visitedScenes.has(nodeId) || connectedIds.includes(nodeId)) {
          // Track the connection as traveled
          if (activeRoomId) {
            const connectionKey = getConnectionKey(activeRoomId, nodeId);
            setTraveledConnections(prev => new Set([...prev, connectionKey]));
          }
          setActiveRoomId(nodeId);
          setVisitedScenes(prev => new Set([...prev, nodeId]));
        }
      }
    } else {
      setActiveRoomId(nodeId);
      if (simulationActive) {
        setVisitedScenes(prev => new Set([...prev, nodeId]));
      }
    }
  };

  const lengthOptions = ["Short", "Short-Medium", "Medium", "Long-Medium", "Long"] as const;

  const sidebarProps = {
    options,
    setOptions,
    entities,
    activeRoomId,
    setActiveRoomId,
    setCenterKey,
    regenerate,
    lengthOptions,
    fogOfWar,
    setFogOfWar,
    simulationActive,
    startSimulation,
    resetSimulation,
    visitedScenes,
    traveledConnections
  };

  // Skip rendering and hydration of complex UI until client-side mount
  if (!mounted) return (
    <div className="flex h-screen bg-slate-950 animate-pulse items-center justify-center">
      <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
    </div>
  );

  return (
    <div className="flex h-screen bg-slate-950 text-slate-200 overflow-hidden font-sans flex-col lg:flex-row w-full max-w-full">
      {/* Desktop Sidebar */}
      <div 
        className="hidden lg:flex border-r border-slate-800 bg-slate-900/50 flex-col shrink-0 h-full relative"
        style={{ width: `${sidebarWidth}px` }}
      >
        <SidebarContent {...sidebarProps} />
        
        {/* Resize Handle */}
        <div
          className="absolute top-0 right-0 w-1 h-full cursor-ew-resize hover:bg-indigo-500/50 transition-colors group"
          onMouseDown={() => setIsResizing(true)}
        >
          <div className="absolute inset-y-0 -right-1 w-3" />
          <div className="absolute top-1/2 -translate-y-1/2 right-0 w-1 h-20 bg-slate-700 group-hover:bg-indigo-500 transition-colors rounded-l" />
        </div>
      </div>

      {/* Mobile Header/Trigger */}
      <div className="lg:hidden flex items-center justify-between px-4 h-14 bg-slate-900/80 border-b border-slate-800 backdrop-blur-md shrink-0 z-50">
        <h1 className="text-sm font-black uppercase tracking-[0.2em] text-indigo-400 flex items-center gap-2">
           <Wand2 className="w-4 h-4" /> Architect
        </h1>
        <div className="flex items-center gap-2">
          <Button 
            variant="ghost" 
            size="icon" 
            className="text-slate-400"
            onClick={() => {
              setCenterKey(prev => prev + 1);
            }}
          >
            <Crosshair className="w-4 h-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            className="text-slate-400"
            onClick={() => {
              regenerate();
              setCenterKey(prev => prev + 1);
            }}
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="text-slate-400">
                <Menu className="w-5 h-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 border-r border-slate-800 bg-slate-900 w-[90vw] max-w-2xl">
               <SidebarContent {...sidebarProps} />
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* Main Preview Area */}
      <div className="flex-1 relative flex flex-col bg-slate-950/20 opacity-90 min-w-0 overflow-hidden">
        <div 
          className="absolute inset-0 z-0 opacity-[0.03]" 
          style={{ 
            backgroundImage: `radial-gradient(circle at 1px 1px, #6366f1 1px, transparent 0)`,
            backgroundSize: '24px 24px' 
          }} 
        />
        <div className="absolute inset-0 bg-slate-950/40 z-0" />
        
        <div className="flex-1 relative z-10 h-full min-h-0">
          <SceneMap 
            entities={entities} 
            currentLocationId={activeRoomId || ""} 
            onNodeClick={handleNodeClick}
            showAll={!fogOfWar}
            centerKey={centerKey}
            visitedScenes={fogOfWar ? visitedScenes : undefined}
            traveledConnections={fogOfWar ? traveledConnections : undefined}
          />
        </div>
      </div>
    </div>
  );
}
