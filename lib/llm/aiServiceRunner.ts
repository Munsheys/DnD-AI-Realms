import { AIServiceId, AIDataKey } from "./aiServiceRegistry";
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
  options?: { promptOverride?: string; systemOverride?: string }
): Promise<Record<string, any>> {
  
  switch (id) {
    case "intent-classifier":
      const { classifyIntent } = await import("./intentClassifierService");
      if (!input.playerInput) throw new Error("Missing dependency: playerInput");
      
      // If mock intent is requested, skip LLM
      if ((input as any).mockIntent) {
          return { 
              intent: (input as any).mockIntent,
              _debug: { mocked: true }
          };
      }

      const intentResult = await classifyIntent({
          playerText: input.playerInput,
          knownEntities: (gameState as any).proximalEntities?.map((e: any) => e.id) || [],
          sceneId: (gameState as any).currentSceneId || "unknown"
      });
      return { 
          intent: intentResult,
          _debug: { 
              prompt: options?.promptOverride, // If we had a way to get it without calling
              service: id 
          }
      };

    case "rule-interpreter":
      const { interpretRules } = await import("./ruleInterpreterService");
      if (!input.intent) throw new Error("Missing dependency: intent");
      
      const ruleResult = await interpretRules(gameState, {
          actor: (gameState as any).players?.[0] || { name: "Player" }, // Fallback for debug
          content: input.intent.actionText || input.playerInput || "Unknown Action",
          context: input.intent.reason
      });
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
      });
      return { 
          sceneDraft: sceneDraftResult.sceneDraft 
      };

    case "entity-populator":
      // Map input to EntityPopulatorInput
      if (!input.sceneDraft) throw new Error("Missing dependency: sceneDraft");
      
      const populatorInput = await prepareEntityPopulatorInput(
          "ENEMY", // Default for monster/populator in sandbox
          input.sceneDraft.description,
          { level: 1 } // Initial mechanic data
      );

      const entityResult = await populateEntity(populatorInput);
      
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
          }]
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
      });

      return {
          narration: narrationResult.narration.narration.resolution // Extract text
      };

    default:
      console.warn(`No adapter for service ${id}`);
      return {};
  }
}
