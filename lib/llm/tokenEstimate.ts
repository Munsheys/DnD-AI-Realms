/**
 * Local Token Estimation
 * Since Ollama doesn't always return token counts in the simplified response,
 * we use a character-based approximation.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  // Approximation: ~4 chars per token for English text
  return Math.ceil(text.length / 4);
}
