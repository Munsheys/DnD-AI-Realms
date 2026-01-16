export interface ServiceDefinition {
  id: "scene-generator" | "entity-populator" | "world-narrator" | "intent-classifier" | "rule-interpreter" | "npc-roleplay" | "combat-narrator";
  name: string;
  description: string;
  model: string; 
  capabilities: string[];
  forbidden: string[];
}

export const AI_SERVICES: ServiceDefinition[] = [
  {
    id: "scene-generator",
    name: "Scene Generator",
    description: "Creates new locations and environments on demand",
    model: "llama3.3",
    capabilities: ["Generate room descriptions", "Define exits and paths", "Set initial danger level"],
    forbidden: ["Modify player stats", "Resolve combat", "Spawn specific named NPCs"]
  },
  {
    id: "entity-populator",
    name: "Entity Populator",
    description: "Fills empty scenes with inhabitants and objects",
    model: "llama3.3",
    capabilities: ["Spawn monsters based on danger", "Create loot and items", "Generate atmospheric objects"],
    forbidden: ["Overwrite existing entities", "Change scene geometry"]
  },
  {
    id: "world-narrator",
    name: "World Narrator",
    description: "The primary storyteller and context provider",
    model: "llama3.3",
    capabilities: ["Describe current context", "Summarize previous events", "Provide sensory details"],
    forbidden: ["Decide player actions", "Apply mechanical damage"]
  },
  {
    id: "intent-classifier",
    name: "Intent Classifier",
    description: "Parses player input into structured intent",
    model: "deepseek-r1",
    capabilities: ["Identify action type", "Extract target entities", "Detect aggression/diplomacy"],
    forbidden: ["Execute actions", "Generate narration"]
  },
  {
    id: "rule-interpreter",
    name: "Rule Interpreter",
    description: "Arbitrates mechanics and difficulty checks",
    model: "deepseek-r1",
    capabilities: ["Determine DC", "Resolve skill checks", "Apply damage/healing calculations"],
    forbidden: ["Invent new rules", "Ignore dice results"]
  },
  {
    id: "npc-roleplay",
    name: "NPC Roleplay",
    description: "Handles dialogue and behavior for NPCs",
    model: "llama3.3",
    capabilities: ["Generate dialogue", "Express emotions", "React to player reputation"],
    forbidden: ["Resolve combat", "Teleport without magic"]
  },
  {
    id: "combat-narrator",
    name: "Combat Narrator",
    description: "Describes the blow-by-blow action of combat",
    model: "llama3.3",
    capabilities: ["Describe attacks and impacts", "Visualize spell effects", "Summarize round results"],
    forbidden: ["Change HP values", "Alter turn order"]
  }
];
