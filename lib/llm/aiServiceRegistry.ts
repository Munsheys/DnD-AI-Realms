export type AIServiceId = 
  | "scene-generator"
  | "entity-populator"
  | "world-narrator"
  | "intent-classifier"
  | "rule-interpreter"
  | "npc-roleplay"
  | "combat-narrator"
  | "narrator-service";

export type AIDataKey = 
  | "playerInput"
  | "sceneDraft"
  | "entitiesResolved"
  | "engineDirective" // Rules/Mechanics output
  | "intent"
  | "narration"
  | "npcDialogue"
  | "combatResult"
  | "diceRoll"
  | "worldConfig"
  | "sceneMap"
  | "heartbeat"
  | "gatekeeperDecision"
  | "playerData"
  | "referenceDB"
  | "campaignSeed";

export interface AIServiceSpec {
  id: AIServiceId;
  requires: AIDataKey[];
  provides: AIDataKey[];
  canSpeculate: boolean;
  model: string; // Preferred model
  description: string;
  category: "AI Gameplay Services" | "Simulation & Generation" | "Core Mechanics Engine" | "Orchestration";
}

export const AI_SERVICE_REGISTRY: Record<AIServiceId, AIServiceSpec> = {
  "scene-generator": {
    id: "scene-generator",
    requires: ["campaignSeed"],
    provides: ["sceneDraft"],
    canSpeculate: true,
    model: "llama3.3",
    description: "Generates visual and spatial description of the scene",
    category: "Simulation & Generation"
  },
  "entity-populator": {
    id: "entity-populator",
    requires: ["sceneDraft", "sceneMap"],
    provides: ["entitiesResolved"],
    canSpeculate: true,
    model: "llama3.3",
    description: "Populates the scene with creatures and items",
    category: "Simulation & Generation"
  },
  "intent-classifier": {
    id: "intent-classifier",
    requires: ["playerInput", "playerData"],
    provides: ["intent"],
    canSpeculate: false,
    model: "deepseek-r1",
    description: "Parses user text into structured action intent",
    category: "AI Gameplay Services"
  },
  "rule-interpreter": {
    id: "rule-interpreter",
    requires: ["intent", "referenceDB", "playerData"],
    provides: ["engineDirective"],
    canSpeculate: false,
    model: "deepseek-r1",
    description: "Adjudicates success/failure and mechanics",
    category: "Core Mechanics Engine"
  },
  "world-narrator": {
    id: "world-narrator",
    requires: ["sceneDraft", "entitiesResolved", "engineDirective", "npcDialogue"],
    provides: ["narration"],
    canSpeculate: false,
    model: "llama3.3",
    description: "Weaves context and outcomes into final response",
    category: "AI Gameplay Services"
  },
  "npc-roleplay": {
    id: "npc-roleplay",
    requires: ["sceneDraft", "entitiesResolved"],
    provides: ["npcDialogue"],
    canSpeculate: true,
    model: "llama3.3",
    description: "Simulates NPC behavior and dialogue",
    category: "AI Gameplay Services"
  },
  "combat-narrator": {
    id: "combat-narrator",
    requires: ["engineDirective", "combatResult"],
    provides: ["narration"],
    canSpeculate: false,
    model: "llama3.3",
    description: "Describes tactical combat actions",
    category: "AI Gameplay Services"
  },
  "narrator-service": {
    id: "narrator-service",
    requires: ["sceneDraft", "engineDirective"],
    provides: ["narration"],
    canSpeculate: false,
    model: "llama3.3",
    description: "General narrative weaver for non-combat events",
    category: "AI Gameplay Services"
  }
};

export const AI_BOOTSTRAP_GRAPH: AIServiceId[] = [
  "scene-generator",
  "entity-populator",
  "world-narrator" // In bootstrap mode, doesn't wait for engine directive
];
