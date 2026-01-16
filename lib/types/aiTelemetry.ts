// AI Service Telemetry Types
// Tracks AI service execution for debugging and observability

export interface AIServiceCall {
  service: "intent-classifier" | "rule-interpreter" | "entity-populator" | "npc-roleplay" | "combat-narrator" | "world-narrator";
  timestamp: number;
  input: any;
  output: any;
  tokensIn: number;
  tokensOut: number;
  duration: number; // milliseconds
}

export interface AIFlowStep {
  step: number;
  name: string;
  timestamp: number;
  input?: any;
  output?: any;
  decision?: string;
  reason?: string;
  tokensUsed?: number;
  modelUsed?: string;
  startedAt?: number;
  endedAt?: number;
  durationMs?: number;
  status: "success" | "error" | "skipped" | "running" | "idle";
  error?: string;
}

export interface AIFlowTrace {
  turnId: string;
  campaignId: string;
  characterId: string;
  playerInput: string;
  timestamp: number;
  steps: AIFlowStep[];
  totalTokens: number;
  finalNarration?: {
    action: string;
    resolution: string;
  };
  signals?: any;
}

// Global store for AI flow traces (in-memory for debugging)
// In production, this would be persisted to a database
const aiFlowTraces: Map<string, AIFlowTrace> = new Map();

export function createAIFlowTrace(
  campaignId: string,
  characterId: string,
  playerInput: string
): string {
  const turnId = `turn-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  aiFlowTraces.set(turnId, {
    turnId,
    campaignId,
    characterId,
    playerInput,
    timestamp: Date.now(),
    steps: [],
    totalTokens: 0
  });
  
  return turnId;
}

export function addAIFlowStep(turnId: string, step: AIFlowStep) {
  const trace = aiFlowTraces.get(turnId);
  if (!trace) {
    console.warn(`[AI_FLOW] No trace found for turnId: ${turnId}`);
    return;
  }
  
  trace.steps.push(step);
  if (step.tokensUsed) {
    trace.totalTokens += step.tokensUsed;
  }
}

export function finalizeAIFlowTrace(
  turnId: string,
  narration?: { action: string; resolution: string },
  signals?: any
) {
  const trace = aiFlowTraces.get(turnId);
  if (!trace) return;
  
  trace.finalNarration = narration;
  trace.signals = signals;
}

export function getAIFlowTrace(turnId: string): AIFlowTrace | undefined {
  return aiFlowTraces.get(turnId);
}

export function getAllAIFlowTraces(campaignId?: string): AIFlowTrace[] {
  const traces = Array.from(aiFlowTraces.values());
  if (campaignId) {
    return traces.filter(t => t.campaignId === campaignId);
  }
  return traces;
}

export function clearAIFlowTraces() {
  aiFlowTraces.clear();
}

// Utility to estimate tokens
export function estimateTokens(text: string): number {
  // Rough estimate: ~4 characters per token
  return Math.ceil(text.length / 4);
}
