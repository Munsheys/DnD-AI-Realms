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
  sceneGenerator: getEnv("SCENE_GENERATOR_MODEL", "llama3.1:8b")
};

export const OLLAMA_CONFIG = {
  baseUrl: getEnv("OLLAMA_BASE_URL", "http://localhost:11434"),
  timeoutMs: parseInt(getEnv("OLLAMA_TIMEOUT_MS", "160000"), 10),
  maxTokens: parseInt(getEnv("OLLAMA_MAX_TOKENS", "2048"), 10)
};
