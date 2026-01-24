import { generateText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { GEMINI_CONFIG } from "./modelMap";
import { OllamaOptions, OllamaResult } from "./ollamaClient";
import { estimateTokens } from "./tokenEstimate";

/**
 * Gemini Client Adapter
 * Matches the OllamaResult signature for seamless interchangeability.
 */
export async function callGemini({
  model, // ignored, we use GEMINI_CONFIG.model
  prompt,
  system,
  temperature = 0.7,
  format
}: OllamaOptions): Promise<OllamaResult> {
  
  if (!GEMINI_CONFIG.apiKey) {
    throw new Error("Missing GOOGLE_GENERATIVE_AI_API_KEY for Gemini provider");
  }

  const google = createGoogleGenerativeAI({
    apiKey: GEMINI_CONFIG.apiKey,
  });

  const start = Date.now();

  // Determine model: Prefer explicit override, then falling back to config
  const selectedModel = (model && model.startsWith("gemini-")) 
      ? model 
      : GEMINI_CONFIG.model;

  try {
    console.log(`[GEMINI] Calling model: ${selectedModel}`);
    const result = await generateText({
      model: google(selectedModel),
      prompt,
      system,
      temperature: temperature || GEMINI_CONFIG.temperature,
    });

    const durationMs = Date.now() - start;
    const tokensUsed = result.usage.totalTokens || estimateTokens(result.text);

    return {
      text: result.text,
      model: selectedModel,
      tokensUsed,
      durationMs
    };

  } catch (error: any) {
    throw new Error(`Gemini API Error: ${error.message}`);
  }
}
