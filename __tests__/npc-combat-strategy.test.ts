import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generateNPCCombatDecision } from '../lib/llm/npcCombatService';
import { callOllama } from '../lib/llm/ollamaClient';
import { callGemini } from '../lib/llm/geminiClient';
import { ACTIVE_PROVIDER } from '../lib/llm/modelMap';

// Mock AI clients
vi.mock('../lib/llm/ollamaClient', () => ({
  callOllama: vi.fn()
}));

vi.mock('../lib/llm/geminiClient', () => ({
  callGemini: vi.fn()
}));

describe('NPC Combat Strategy AI', () => {
  const mockInput = {
    npcId: 'npc-1',
    npcName: 'Orc Chieftain',
    npcStats: {
      hp: 100,
      maxHp: 100,
      threatLevel: 'boss',
      level: 10,
      stats: { str: 18, dex: 12, con: 16, int: 10, wis: 12, cha: 14 }
    } as any,
    alivePlayers: [
      { id: 'player-1', name: 'Alice', hp: 20, maxHp: 50 },
      { id: 'player-2', name: 'Bob', hp: 45, maxHp: 45 }
    ],
    allies: [],
    sceneId: 'arena',
    turnNumber: 5
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should use LLM to make a strategic decision (Ollama path)', async () => {
    // Force Ollama provider for this test if possible, or just mock the active one
    const mockDecision = {
      intent: 'combat',
      targetId: 'player-1',
      actionText: 'The Orc Chieftain lunges at Alice, seeing her weakness!',
      reasoning: 'Targeting the lowest HP player to secure a kill.'
    };

    (callOllama as any).mockResolvedValue({
      text: JSON.stringify(mockDecision),
      model: 'llama3.1:8b',
      tokensUsed: 150,
      durationMs: 500
    });

    // If ACTIVE_PROVIDER is ollama
    if (ACTIVE_PROVIDER === 'ollama') {
      const result = await generateNPCCombatDecision(mockInput);
      expect(result.success).toBe(true);
      expect(result.decision?.targetId).toBe('player-1');
      expect(result.decision?.reasoning).toContain('Targeting the lowest HP player');
      expect(callOllama).toHaveBeenCalled();
    }
  });

  it('should fallback to heuristics if LLM fails', async () => {
    (callOllama as any).mockRejectedValue(new Error('Connection failed'));
    (callGemini as any).mockRejectedValue(new Error('API key missing'));

    const result = await generateNPCCombatDecision(mockInput);
    
    expect(result.success).toBe(true);
    expect(result.decision).not.toBeNull();
    expect(result.decision?.reasoning).toContain('Heuristic Fallback');
    // Default heuristic targets the first player
    expect(result.decision?.targetId).toBe('player-1');
  });

  it('should handle boss-specific logic in prompt context (verified via mock inspection)', async () => {
    (callOllama as any).mockResolvedValue({
      text: JSON.stringify({ intent: 'combat', targetId: 'p1', actionText: 'Attack', reasoning: 'Boss logic' }),
    });

    await generateNPCCombatDecision(mockInput);

    if (ACTIVE_PROVIDER === 'ollama') {
      const lastCall = (callOllama as any).mock.calls[0][0];
      expect(lastCall.prompt).toContain('Is Boss: true');
      expect(lastCall.prompt).toContain('Threat Level: boss');
    }
  });

    it('should correctly parse JSON even if wrapped in markdown code blocks', async () => {
    const mockDecision = {
      intent: 'combat',
      targetId: 'player-1',
      actionText: 'Attack',
      reasoning: 'JSON Test'
    };

    (callOllama as any).mockResolvedValue({
      text: `\`\`\`json\n${JSON.stringify(mockDecision)}\n\`\`\``,
      model: 'llama3.1:8b'
    });

    if (ACTIVE_PROVIDER === 'ollama') {
        const result = await generateNPCCombatDecision(mockInput);
        expect(result.success).toBe(true);
        expect(result.decision?.intent).toBe('combat');
    }
  });
});
