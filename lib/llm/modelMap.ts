/**
 * Configuration for AI Model Mapping
 * Defines which local model handles each micro-service.
 * Reads from environment variables with safe defaults.
 */

function getEnv(key: string, defaultVal: string): string {
  // In a real Next.js app, process.env is available at build/runtime
  return process.env[key] || defaultVal;
}

export const MODEL_MAP = {
  intentClassifier: getEnv("INTENT_MODEL", "deepseek-r1:7b"),
  ruleInterpreter: getEnv("RULE_INTERPRETER_MODEL", "deepseek-r1:7b"),
  entityPopulator: getEnv("ENTITY_POPULATOR_MODEL", "qwen2.5:7b"),
  npcRoleplay: getEnv("NPC_ROLEPLAY_MODEL", "llama3.1:8b"),
  combatNarrator: getEnv("COMBAT_NARRATOR_MODEL", "llama3.1:8b"),
  worldNarrator: getEnv("WORLD_NARRATOR_MODEL", "llama3.1:8b"),
  sceneGenerator: getEnv("SCENE_GENERATOR_MODEL", "llama3.1:8b"),
  npcDecision: getEnv("NPC_DECISION_MODEL", "llama3.1:8b")
};

export const OLLAMA_CONFIG = {
  baseUrl: getEnv("OLLAMA_BASE_URL", "http://localhost:11434"),
  timeoutMs: parseInt(getEnv("OLLAMA_TIMEOUT_MS", "160000"), 10),
  maxTokens: parseInt(getEnv("OLLAMA_MAX_TOKENS", "2048"), 10)
};

// 4.6+ Granular Gemini Models
export const GEMINI_MODELS = {
  flash: "gemini-1.5-flash-latest", // Fast/Cheap (Logic, Intent)
  pro: "gemini-1.5-pro-latest",     // Reasoning/Creative (Narrative, Entities)
  legacy: "gemini-pro"       // Fallback
};

export const GEMINI_SERVICE_MAP: Record<string, string> = {
  "intent-classifier": GEMINI_MODELS.flash,
  "rule-interpreter": GEMINI_MODELS.flash,
  "entity-populator": GEMINI_MODELS.pro,
  "npc-roleplay": GEMINI_MODELS.pro,
  "combat-narrator": GEMINI_MODELS.pro,
  "world-narrator": GEMINI_MODELS.pro,
  "scene-generator": GEMINI_MODELS.pro,
  "narrator-service": GEMINI_MODELS.pro,
  "npc-decision": GEMINI_MODELS.flash
};

export const GEMINI_CONFIG = {
  apiKey: getEnv("GOOGLE_GENERATIVE_AI_API_KEY", ""),
  // Default fallback if service not found in map
  model: getEnv("GEMINI_MODEL", "gemini-1.5-flash"), 
  temperature: parseFloat(getEnv("GEMINI_TEMPERATURE", "0.7")),
  maxTokens: parseInt(getEnv("GEMINI_MAX_TOKENS", "2048"), 10)
};

export type LLMProvider = "ollama" | "gemini";
export const ACTIVE_PROVIDER: LLMProvider = (getEnv("LLM_PROVIDER", "ollama") as LLMProvider);
