import { AIDataKey } from "@/lib/llm/aiServiceRegistry";

export type EngineSystemId = 
  | "world-generation"
  | "dice-engine"
  | "combat-engine";

export interface EngineSystemSpec {
  id: EngineSystemId;
  requires: AIDataKey[];
  provides: AIDataKey[];
  description: string;
}

export const ENGINE_SYSTEM_REGISTRY: Record<EngineSystemId, EngineSystemSpec> = {
  "world-generation": {
    id: "world-generation",
    requires: ["worldConfig"],
    provides: ["sceneMap"],
    description: "Procedural generation of scene graphs and layouts"
  },
  "dice-engine": {
    id: "dice-engine",
    requires: [], // deterministic/input-based
    provides: ["diceRoll"],
    description: "Standard D&D dice resolution (e.g. 1d20+5)"
  },
  "combat-engine": {
    id: "combat-engine",
    requires: ["engineDirective"], 
    provides: ["combatResult"],
    description: "Turn-based combat state resolution"
  }
};
