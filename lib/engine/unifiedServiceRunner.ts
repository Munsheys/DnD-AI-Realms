
import { AIServiceId, AI_SERVICE_REGISTRY, AIDataKey } from "@/lib/llm/aiServiceRegistry";
import { EngineSystemId, ENGINE_SYSTEM_REGISTRY } from "@/lib/engine/engineRegistry";
import { runAIServiceAdapter } from "@/lib/llm/aiServiceRunner";
import { runEngineSystemAdapter } from "@/lib/engine/engineRunner";
import { GameState } from "@/lib/types/game";
import { LLMProvider } from "@/lib/llm/modelMap";

export interface ServiceExecutionResult {
  serviceId: string;
  status: "SUCCESS" | "ERROR";
  output?: any;
  debug?: any;
  durationMs: number;
}

export interface UnifiedExecutionLog {
  results: ServiceExecutionResult[];
  finalData: Record<string, any>;
}

/**
 * Unified Service Runner
 * The singular engine-layer entry point for executing ANY service (AI or Deterministic).
 * Implements automated recursive dependency resolution.
 */
export async function runUnifiedService(
  serviceId: AIServiceId | EngineSystemId,
  inputData: Record<string, any>,
  gameState: GameState,
  options?: { 
    provider?: LLMProvider;
    promptOverride?: string;
    systemOverride?: string;
    skipDependencies?: boolean;
  }
): Promise<UnifiedExecutionLog> {
  const currentData = { ...inputData };
  const executionLog: ServiceExecutionResult[] = [];

  const resolveDependencies = async (id: string) => {
    if (options?.skipDependencies) return;

    let spec: any = AI_SERVICE_REGISTRY[id as AIServiceId];
    if (!spec) spec = ENGINE_SYSTEM_REGISTRY[id as EngineSystemId];
    if (!spec) return;

    for (const reqKey of (spec.requires as AIDataKey[])) {
      if (currentData[reqKey] === undefined) {
        // Find a service that provides this
        const aiProvider = Object.values(AI_SERVICE_REGISTRY).find(s => s.provides.includes(reqKey));
        if (aiProvider && aiProvider.id !== id) {
          await resolveDependencies(aiProvider.id);
          await runStep(aiProvider.id);
          continue;
        }

        const engineProvider = Object.values(ENGINE_SYSTEM_REGISTRY).find(s => s.provides.includes(reqKey));
        if (engineProvider && engineProvider.id !== id) {
          await resolveDependencies(engineProvider.id);
          await runStep(engineProvider.id);
        }
      }
    }
  };

  const runStep = async (id: string) => {
    // Avoid redundant runs in the same chain
    if (executionLog.find(l => l.serviceId === id && l.status === "SUCCESS")) return;

    const start = Date.now();
    try {
      console.log(`[UNIFIED_RUNNER] Executing ${id}...`);
      
      let result;
      if (ENGINE_SYSTEM_REGISTRY[id as EngineSystemId]) {
        result = await runEngineSystemAdapter(id as EngineSystemId, currentData as any, gameState, { 
          promptOverride: options?.promptOverride 
        });
      } else {
        result = await runAIServiceAdapter(id as AIServiceId, currentData as any, gameState, {
          provider: options?.provider,
          promptOverride: options?.promptOverride,
          systemOverride: options?.systemOverride
        });
      }

      Object.assign(currentData, result);

      executionLog.push({
        serviceId: id,
        status: "SUCCESS",
        output: result,
        debug: result._debug || {},
        durationMs: Date.now() - start
      });
    } catch (error: any) {
      console.error(`[UNIFIED_RUNNER] Error in ${id}:`, error.message);
      executionLog.push({
        serviceId: id,
        status: "ERROR",
        output: error.message,
        durationMs: Date.now() - start
      });
      throw error;
    }
  };

  // 1. Resolve Dependencies for the top-level target first
  await resolveDependencies(serviceId);

  // 2. Run the actual target
  await runStep(serviceId);

  return {
    results: executionLog,
    finalData: currentData
  };
}
