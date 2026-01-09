import { generateText, streamText } from "ai";
import { openai } from "@ai-sdk/openai";
import { google } from "@ai-sdk/google";

export type ModelProvider = "openai" | "google";

/**
 * Agnostic adapter for LLM interactions.
 */
export class LLMOrchestrator {
  private provider: ModelProvider;
  private modelName: string;

  constructor() {
    // Default to Google/Gemini if not specified in env
    this.provider = (process.env.LLM_PROVIDER as ModelProvider) || "google";
    this.modelName = process.env.LLM_MODEL || (this.provider === "google" ? "gemini-2.0-flash" : "gpt-4o");
  }

  private getModel() {
    if (this.provider === "openai") {
      return openai(this.modelName);
    }
    return google(this.modelName);
  }

  /**
   * Generates a streaming response for the campaign narration.
   */
  async streamNarration(prompt: string) {
    const model = this.getModel();
    
    return streamText({
      model,
      prompt,
      temperature: 0.7,
    });
  }

  /**
   * Non-streaming call, useful for retries or internal validations.
   */
  async generateNarration(prompt: string) {
    const model = this.getModel();

    const { text } = await generateText({
      model,
      prompt,
      temperature: 0.2, // Lower temperature for more deterministic signals during retry
    });

    return text;
  }
}

export const orchestrator = new LLMOrchestrator();
