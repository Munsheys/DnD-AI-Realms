export type AIServiceId = 
  | "scene-generator"
  | "entity-populator"
  | "world-narrator"
  | "intent-classifier"
  | "rule-interpreter"
  | "npc-roleplay"
  | "combat-narrator";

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
  | "sceneMap";

export interface AIServiceSpec {
  id: AIServiceId;
  requires: AIDataKey[];
  provides: AIDataKey[];
  canSpeculate: boolean;
  model: string; // Preferred model
  description: string;
}

export const AI_SERVICE_REGISTRY: Record<AIServiceId, AIServiceSpec> = {
  "scene-generator": {
    id: "scene-generator",
    requires: [], // Can run immediately if triggered
    provides: ["sceneDraft"],
    canSpeculate: true,
    model: "llama3.3",
    description: "Generates visual and spatial description of the scene"
  },
  "entity-populator": {
    id: "entity-populator",
    requires: ["sceneDraft"], // Needs the scene to exist first
    provides: ["entitiesResolved"],
    canSpeculate: true,
    model: "llama3.3",
    description: "Populates the scene with creatures and items"
  },
  "intent-classifier": {
    id: "intent-classifier",
    requires: ["playerInput"],
    provides: ["intent"],
    canSpeculate: false,
    model: "deepseek-r1",
    description: "Parses user text into structured action intent"
  },
  "rule-interpreter": {
    id: "rule-interpreter",
    requires: ["intent"],
    provides: ["engineDirective"],
    canSpeculate: false,
    model: "deepseek-r1",
    description: "Adjudicates success/failure and mechanics"
  },
  "world-narrator": {
    id: "world-narrator",
    requires: ["sceneDraft", "entitiesResolved", "engineDirective"], // Needs everything to tell the final story
    provides: ["narration"],
    canSpeculate: false,
    model: "llama3.3",
    description: "Weaves context and outcomes into final response"
  },
  "npc-roleplay": {
    id: "npc-roleplay",
    requires: ["sceneDraft", "entitiesResolved"], // Can start thinking about dialogue once entities exist
    provides: ["npcDialogue"],
    canSpeculate: true,
    model: "llama3.3",
    description: "Simulates NPC behavior and dialogue"
  },
  "combat-narrator": {
    id: "combat-narrator",
    requires: ["engineDirective"], // Only narratives if combat occurred
    provides: ["narration"], // Merges into narration
    canSpeculate: false,
    model: "llama3.3",
    description: "Describes tactical combat actions"
  }
};

export const AI_BOOTSTRAP_GRAPH: AIServiceId[] = [
  "scene-generator",
  "entity-populator",
  "world-narrator" // In bootstrap mode, doesn't wait for engine directive
];
