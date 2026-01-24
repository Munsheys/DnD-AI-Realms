import { AIDataKey } from "@/lib/llm/aiServiceRegistry";

export type EngineSystemId = 
  | "world-generation"
  | "dice-engine"
  | "combat-engine"
  | "action-resolver"
  | "rest-system"
  | "character-simulation"
  | "enemy-generation"
  | "item-generation"
  | "action-gatekeeper"
  | "system-validator"
  | "engine-heartbeat"
  | "inventory-system"
  | "economy-system";

export interface EngineSystemSpec {
  id: EngineSystemId;
  requires: AIDataKey[];
  provides: AIDataKey[];
  description: string;
  category: "AI Gameplay Services" | "Simulation & Generation" | "Core Mechanics Engine" | "Orchestration";
}

export const ENGINE_SYSTEM_REGISTRY: Record<EngineSystemId, EngineSystemSpec> = {
  "world-generation": {
    id: "world-generation",
    requires: ["worldConfig"],
    provides: ["sceneMap", "worldConfig"],
    description: "Procedural generation of scene graphs and layouts",
    category: "Simulation & Generation"
  },
  "dice-engine": {
    id: "dice-engine",
    requires: ["gatekeeperDecision"],
    provides: ["diceRoll"],
    description: "Standard D&D dice resolution (e.g. 1d20+5)",
    category: "Core Mechanics Engine"
  },
  "combat-engine": {
    id: "combat-engine",
    requires: ["engineDirective", "diceRoll"], 
    provides: ["combatResult"],
    description: "Turn-based combat state resolution",
    category: "Core Mechanics Engine"
  },
  "action-resolver": {
    id: "action-resolver",
    requires: ["engineDirective", "diceRoll", "gatekeeperDecision"],
    provides: ["worldConfig"], // Can update world state
    description: "Resolves intent into world state changes",
    category: "Core Mechanics Engine"
  },
  "rest-system": {
    id: "rest-system",
    requires: ["playerData"],
    provides: ["worldConfig"],
    description: "Handles short and long rest mechanics",
    category: "Core Mechanics Engine"
  },
  "character-simulation": {
    id: "character-simulation",
    requires: ["referenceDB"],
    provides: ["entitiesResolved"],
    description: "Balanced character attribute generation",
    category: "Simulation & Generation"
  },
  "enemy-generation": {
    id: "enemy-generation",
    requires: ["sceneDraft", "campaignSeed"],
    provides: ["entitiesResolved"],
    description: "Spawns hostiles based on area danger",
    category: "Simulation & Generation"
  },
  "item-generation": {
    id: "item-generation",
    requires: ["sceneDraft", "campaignSeed"],
    provides: ["entitiesResolved"],
    description: "Generates loot, equipment, and quest items",
    category: "Simulation & Generation"
  },
  "action-gatekeeper": {
    id: "action-gatekeeper",
    requires: ["intent"],
    provides: ["gatekeeperDecision"],
    description: "Evaluates if an intent requires mechanical resolution (rolls)",
    category: "Orchestration"
  },
  "system-validator": {
    id: "system-validator",
    requires: ["heartbeat"],
    provides: ["gatekeeperDecision"], // Dummy providing to show it checks logic
    description: "Performs engine authority and logic health checks",
    category: "Orchestration"
  },
  "engine-heartbeat": {
    id: "engine-heartbeat",
    requires: ["worldConfig"],
    provides: ["heartbeat"],
    description: "Main game loop and state synchronization",
    category: "Orchestration"
  },
  "inventory-system": {
    id: "inventory-system",
    requires: ["intent", "gatekeeperDecision"],
    provides: ["worldConfig"], // Can modify inventory state
    description: "Manages inventory transfers and capacity validation",
    category: "Core Mechanics Engine"
  },
  "economy-system": {
    id: "economy-system",
    requires: ["intent", "playerData"],
    provides: ["worldConfig"], // Can modify gold amounts
    description: "Handles currency transactions and price calculations",
    category: "Core Mechanics Engine"
  }
};
