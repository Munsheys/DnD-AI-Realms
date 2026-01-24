import { callOllama } from "./ollamaClient";
import { MODEL_MAP, LLMProvider } from "./modelMap";
import { AIFlowStep } from "@/lib/types/aiTelemetry";

export interface SceneGeneratorInput {
  biome: string;
  dangerLevel: number;
  timeOfDay: string;
  theme: string;
}

export interface SceneDraftOutput {
  description: string;
  atmosphere: string;
  exits: string[];
  reason: string;
}

export interface SceneGenerationResult {
  sceneDraft: SceneDraftOutput;
  debug: {
    model: string;
    tokens: number;
    durationMs: number;
    steps: AIFlowStep[];
    system?: string;
    prompt?: string;
  };
}

function compileSceneGeneratorPrompt(input: SceneGeneratorInput): string {
  return `
    Generate a descriptive draft for a new D&D scene.
    Theme: ${input.theme}
    Biome: ${input.biome}
    Danger Level: ${input.dangerLevel} (Scale 1-10)
    Time of Day: ${input.timeOfDay}

    Role: You are a world builder. Focus on evocative, sensory language.
    Constraint: Propose exactly 2-3 logical exits based on the environment (e.g., "dark tunnel", "narrow staircase").
    
    Format:
    {
      "description": "Sensory-rich description of the scene",
      "atmosphere": "Brief summary of the mood (e.g., 'Ominous', 'Serene')",
      "exits": ["exit 1", "exit 2"],
      "reason": "Why this description fits the biome and danger level"
    }
  `;
}

export async function generateSceneDraft(
  input: SceneGeneratorInput,
  options?: { provider?: LLMProvider; modelOverride?: string }
): Promise<SceneGenerationResult> {
  const prompt = compileSceneGeneratorPrompt(input);
  const startTime = Date.now();
  
  try {
    const response = await callOllama({
      model: options?.modelOverride || MODEL_MAP.sceneGenerator, // Using Llama 3.1/3.3 for high-quality description
      prompt,
      system: "You are a World Generator. Generate valid JSON scene drafts.",
      provider: options?.provider
    });
    
    const jsonMatch = response.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON found in Scene Generator response");
    }
    
    const draft: SceneDraftOutput = JSON.parse(jsonMatch[0]);
    
    // Construct Trace Step
    const step: AIFlowStep = {
      step: 1,
      name: "Scene Draft Generation",
      timestamp: startTime,
      input: input,
      output: draft,
      decision: `Generated ${draft.atmosphere} scene`,
      reason: draft.reason,
      tokensUsed: response.tokensUsed,
      modelUsed: response.model,
      durationMs: response.durationMs,
      status: "success"
    };

    return {
      sceneDraft: draft,
      debug: {
        model: response.model,
        tokens: response.tokensUsed,
        durationMs: response.durationMs,
        steps: [step],
        system: "You are a World Generator. Generate valid JSON scene drafts.",
        prompt: prompt
      }
    };
    
  } catch (error: any) {
    console.error("[SCENE_GENERATOR] Error:", error.message);
    
    const errorStep: AIFlowStep = {
      step: 1,
      name: "Scene Draft Generation",
      timestamp: startTime,
      input: input,
      status: "error",
      error: error.message,
      durationMs: Date.now() - startTime
    };

    throw {
       message: `Scene generation failed: ${error.message}`,
       debug: {
          model: MODEL_MAP.sceneGenerator,
          tokens: 0,
          durationMs: Date.now() - startTime,
          steps: [errorStep]
       }
    };
  }
}
