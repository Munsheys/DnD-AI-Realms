import { AIServiceId, AIDataKey } from "./aiServiceRegistry";
import { LLMProvider, ACTIVE_PROVIDER, GEMINI_SERVICE_MAP } from "./modelMap";
import { populateEntity, prepareEntityPopulatorInput } from "./entityPopulatorService";
import { generateWorldNarration } from "./worldNarratorService";
import { generateSceneDraft } from "./sceneGeneratorService";
import { GameState } from "@/lib/types/game";

/**
 * Maps generic scheduler inputs to specific service function calls.
 */
export async function runAIServiceAdapter(
  id: AIServiceId, 
  input: Record<AIDataKey, any>, 
  gameState: GameState,
  options?: { promptOverride?: string; systemOverride?: string; provider?: LLMProvider }
): Promise<Record<string, any>> {
  
  // 4.6+ Determine granular model override if using Gemini
  const effectiveProvider = options?.provider || ACTIVE_PROVIDER;
  const modelOverride = effectiveProvider === "gemini" ? GEMINI_SERVICE_MAP[id] : undefined;

  switch (id) {
    case "intent-classifier":
      const { classifyIntent } = await import("./intentClassifierService");
      if (!input.playerInput) throw new Error("Missing dependency: playerInput");
      
      // If mock intent is requested, skip LLM
      if ((input as any).mockIntent) {
          return { 
              intent: {
                  actions: [{
                      intent: (input as any).mockIntent,
                      actionText: "Mocked action",
                      isFlavor: false,
                      reason: "Manual mock injection"
                  }],
                  confidence: 1.0
              },
              _debug: { mocked: true }
          };
      }

      const intentResult = await classifyIntent({
          playerText: input.playerInput,
          knownEntities: (gameState as any).proximalEntities?.map((e: any) => e.id) || [],
          sceneId: (gameState as any).currentSceneId || "unknown"
      }, { provider: options?.provider, modelOverride });
      return { 
          intent: intentResult,
          _debug: intentResult._debug 
      };

    case "rule-interpreter":
      const { interpretRules } = await import("./ruleInterpreterService");
      if (!input.intent) throw new Error("Missing dependency: intent");
      
      // Support both single ActionIntent and the new MultiIntent format
      const activeAction = input.intent.actions ? input.intent.actions[0] : input.intent;
      
      const ruleResult = await interpretRules(gameState, {
          actor: (gameState as any).players?.[0] || { name: "Player" }, // Fallback for debug
          content: activeAction.actionText || input.playerInput || "Unknown Action",
          context: activeAction.reason,
          phaseType: gameState.phaseType || "SIMULTANEOUS"
      }, { provider: options?.provider, modelOverride });
      return { 
          engineDirective: ruleResult.interpretation,
          _debug: ruleResult.debug
      };

    case "scene-generator":
      const sceneDraftResult = await generateSceneDraft({
          biome: "stone ruins", // Default for bootstrap
          dangerLevel: 3,
          timeOfDay: gameState.timeOfDay || "Morning",
          theme: gameState.campaignSeed.theme
      }, { provider: options?.provider, modelOverride });
      return { 
          sceneDraft: sceneDraftResult.sceneDraft,
          _debug: sceneDraftResult.debug
      };

    case "entity-populator":
      // Map input to EntityPopulatorInput
      if (!input.sceneDraft) throw new Error("Missing dependency: sceneDraft");
      
      const populatorInput = await prepareEntityPopulatorInput(
          "ENEMY", // Default for monster/populator in sandbox
          input.sceneDraft.description,
          { level: 1 } // Initial mechanic data
      );

      const entityResult = await populateEntity(populatorInput, { provider: options?.provider, modelOverride });
      
      // Merge engine mechanics with AI flavor
      const finalEntity = {
          ...populatorInput.lockedFields,
          ...entityResult.proposal.fillFields
      };

      // Map output to "entitiesResolved" - NOW PROVIDING FULL PROPOSALS
      return { 
          entitiesResolved: [{
              entityType: populatorInput.entityType,
              entity: finalEntity,
              reason: entityResult.proposal.reason
          }],
          _debug: entityResult.debug
      };

    case "world-narrator":
      // Map input to WorldNarrationInput
      if (!input.sceneDraft || !input.entitiesResolved) throw new Error("Missing dependencies");

      const narrationResult = await generateWorldNarration(gameState, {
          actorName: "The World",
          engineDirective: {
              type: "SYSTEM_NOTE",
              reason: `Scene: ${input.sceneDraft.description}. Entities: ${input.entitiesResolved.map((e: any) => e.entity?.name || "Unknown").join(", ")}`
          }
      }, { provider: options?.provider, modelOverride });

      return {
          narration: narrationResult.narration.narration.resolution,
          _debug: narrationResult.debug
      };

    case "narrator-service":
      const { generateWorldNarration: genNarration } = await import("./worldNarratorService");
      const genResult = await genNarration(gameState, {
          actorName: "Narrator",
          engineDirective: input.engineDirective || { type: "SYSTEM_NOTE", reason: "General scene progression" }
      }, { provider: options?.provider, modelOverride });
      return {
          narration: genResult.narration.narration.resolution,
          _debug: genResult.debug
      };

    default:
      console.warn(`No adapter for service ${id}`);
      return {};
  }
}
