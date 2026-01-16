import { OLLAMA_CONFIG } from "./modelMap";
import { estimateTokens } from "./tokenEstimate";

export interface OllamaOptions {
  model: string;
  prompt: string;
  system?: string;
  temperature?: number;
  format?: "json"; 
}

export interface OllamaResult {
  text: string;
  model: string;
  tokensUsed: number;
  durationMs: number;
}

/**
 * Unified Ollama Client
 * Pure transport layer. No game logic.
 * Returns metadata for debugging.
 */
export async function callOllama({
  model,
  prompt,
  system,
  temperature = 0.2,
  format
}: OllamaOptions): Promise<OllamaResult> {
  const start = Date.now();
  
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), OLLAMA_CONFIG.timeoutMs);

    const body: any = {
      model,
      prompt,
      temperature,
      stream: false,
      options: {
        num_ctx: 8192 // Ensure sufficient context
      }
    };

    if (system) body.system = system;
    if (format === "json") body.format = "json";

    const res = await fetch(`${OLLAMA_CONFIG.baseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Ollama API Error (${res.status}): ${errorText}`);
    }

    const data = await res.json();
    const durationMs = Date.now() - start;
    
    // Use data.eval_count if available (tokens output), otherwise estimate
    // Ollama returns 'eval_count' (output tokens) and 'prompt_eval_count' (input tokens)
    // We'll use the response string for consistency if metrics aren't perfect
    const estimated = estimateTokens(data.response);
    const reportedTokens = (data.eval_count || 0) + (data.prompt_eval_count || 0);
    const tokensUsed = reportedTokens > 0 ? reportedTokens : estimated;

    return {
      text: data.response,
      model,
      tokensUsed,
      durationMs
    };

  } catch (error: any) {
    // Better error messages for connection refused
    if (error.cause?.code === "ECONNREFUSED") {
      throw new Error(`Could not connect to Ollama at ${OLLAMA_CONFIG.baseUrl}. Is it running?`);
    }
    throw error;
  }
}
