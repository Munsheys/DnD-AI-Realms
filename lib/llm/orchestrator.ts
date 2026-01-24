import { generateText, streamText } from "ai";
import { openai } from "@ai-sdk/openai";
import { google } from "@ai-sdk/google";

import { ACTIVE_PROVIDER } from "./modelMap";

export type ModelProvider = "openai" | "google" | "ollama";

/**
 * Agnostic adapter for LLM interactions.
 */
export class LLMOrchestrator {
  private provider: ModelProvider;
  private modelName: string;

  constructor() {
    // Sync with global ACTIVE_PROVIDER
    if (ACTIVE_PROVIDER === "gemini") {
      this.provider = "google";
    } else {
      this.provider = "ollama";
    }
    
    this.modelName = process.env.LLM_MODEL || (this.provider === "google" ? "gemini-1.5-flash" : "llama3.1:8b");
  }

  private getModel() {
    if (this.provider === "openai") {
      return openai(this.modelName);
    }
    return google(this.modelName);
  }

  /**
   * Generates a streaming response for the campaign narration.
   * NOTE: Streaming disabled in Phase 9 (Ollama raw REST mode).
   */
  async streamNarration(prompt: string) {
    // For now, fall back to non-streaming or throw
    throw new Error("Streaming not supported in Phase 9 Ollama migration yet.");
  }

  /**
   * Non-streaming call.
   * Redirects to unified Ollama client.
   */
  async generateNarration(prompt: string) {
    const { callOllama } = await import("./ollamaClient");
    // Default to world narrator model if accessed via legacy orchestrator
    return callOllama({
      model: "llama3.1:8b",
      prompt
    });
  }
}

export const orchestrator = new LLMOrchestrator();
