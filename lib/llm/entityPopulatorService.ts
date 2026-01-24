import { callOllama } from "./ollamaClient";
import { MODEL_MAP, LLMProvider } from "./modelMap";
import type { WorldEntity } from "@/lib/types/entity";
import { getCommonReferenceDB, searchReferenceDB, getReferenceDBSummary } from "@/lib/game/commonReferenceDB";
import { AIFlowStep } from "@/lib/types/aiTelemetry";
import { EngineAIConfig, AIAuthority } from "@/lib/types/engineConfig";
import { getEngineConfig } from "@/lib/db/engineConfig";

export interface EntityPopulatorInput {
  entityType: string; // NPC, ITEM, etc (Config casing)
  context: string;
  lockedFields: Record<string, any>;
  aiFillAllowed: Array<{ fieldName: string; authority: AIAuthority; description?: string }>;
  referenceOptions?: any; // Summarized data from CommonReferenceDB
}

export interface EntityProposal {
  fillFields: Record<string, any>;
  reason: string;
}

function compileEntityPopulatorPrompt(input: EntityPopulatorInput): string {
  return `
    You are a D&D Content Filler. Your job is to fill in the "dynamic flavor" fields for a new entity.
    The engine has already determined the "static mechanics" which are LOCKED.

    [ENTITY TYPE]
    ${input.entityType}

    [CONTEXT / THEME]
    ${input.context}

    [LOCKED MECHANICS]
    ${JSON.stringify(input.lockedFields, null, 2)}

    [FIELDS YOU MUST FILL & YOUR AUTHORITY]
    ${input.aiFillAllowed.map(f => `- ${f.fieldName} (Authority: ${f.authority.replace(/_/g, ' ')})${f.description ? `: ${f.description}` : ''}`).join("\n")}

    [AUTHORITY LEVEL DEFINITIONS]
    - FULL AUTHORITY: You have complete creative control. Decisive, final thematic choice.
    - SUGGEST ENGINE: You provide a thematic suggestion which the engine will validate or refine.
    - SUGGEST PLAYER: You provide a suggestion that is highly flavor-focused for player review.

    [RULES]
    1. Provide ONLY values for the fields listed in [FIELDS YOU MUST FILL].
    2. Respect the [LOCKED MECHANICS]. For example, if a weapon is "Legendary", its name and description should reflect that.
    3. PRIORITY: If a field allows linking to the REFERENCE LIBRARY (e.g., "actions", "weaponType", "damageType"), prefer choosing an existing ID or name from [REFERENCE LIBRARY] below rather than inventing one.
    4. Output ONLY valid JSON.
    5. NO mechanics, NO stats, NO references to live world state.

    [REFERENCE LIBRARY (USE AS OPTIONS)]
    ${input.referenceOptions ? JSON.stringify(input.referenceOptions, null, 2) : "No specific templates available. Use standard D&D values."}

    [OUTPUT FORMAT]
    {
      "fillFields": {
        "fieldName": "value",
        ...
      },
      "reason": "Brief thematic justification"
    }
  `;
}

export interface EntityPopulationResult {
  proposal: EntityProposal;
  debug: {
    model: string;
    tokens: number;
    durationMs: number;
    steps: AIFlowStep[];
    system?: string;
    prompt?: string;
  };
}

export async function populateEntity(
  input: EntityPopulatorInput,
  options?: { provider?: LLMProvider; modelOverride?: string }
): Promise<EntityPopulationResult> {
  const prompt = compileEntityPopulatorPrompt(input);
  const startTime = Date.now();
  
  try {
    const response = await callOllama({
      model: options?.modelOverride || MODEL_MAP.entityPopulator,
      prompt,
      system: "You are a Content Filler. Output valid JSON segments.",
      format: "json",
      temperature: 0.7, // A bit of creativity for flavor
      provider: options?.provider
    });
    
    const proposal: EntityProposal = JSON.parse(response.text);
    
    // Construct Trace Step
    const step: AIFlowStep = {
      step: 1,
      name: "Entity Populator Generation",
      timestamp: startTime,
      input: {
        type: input.entityType,
        context: input.context,
        lockedFields: input.lockedFields,
        aiFillAllowed: input.aiFillAllowed.map(f => `${f.fieldName} (${f.authority})`)
      },
      output: proposal,
      decision: `Filled ${input.entityType} flavor`,
      reason: proposal.reason,
      tokensUsed: response.tokensUsed,
      modelUsed: response.model,
      durationMs: response.durationMs,
      status: "success"
    };

    return {
      proposal,
      debug: {
        model: response.model,
        tokens: response.tokensUsed,
        durationMs: response.durationMs,
        steps: [step],
        system: "You are a Content Filler. Output valid JSON segments.",
        prompt: prompt
      }
    };
    
  } catch (error: any) {
    console.error("[ENTITY_POPULATOR] Error:", error.message);
    
    const errorStep: AIFlowStep = {
      step: 1,
      name: "Entity Populator Generation",
      timestamp: startTime,
      input: input,
      status: "error",
      error: error.message,
      durationMs: Date.now() - startTime
    };

    throw {
       message: `Entity population failed: ${error.message}`,
       debug: {
          model: MODEL_MAP.entityPopulator,
          tokens: 0,
          durationMs: Date.now() - startTime,
          steps: [errorStep]
       }
    };
  }
}

/**
 * Helper to prepare input based on the absolute Engine Configuration
 */
export async function prepareEntityPopulatorInput(
  rawType: string, 
  context: string, 
  initialData: Record<string, any>
): Promise<EntityPopulatorInput> {
  const config = await getEngineConfig();
  const entityType = rawType.toUpperCase();
  const typeConfig = config?.configs[entityType];

  if (!typeConfig) {
    return {
      entityType,
      context,
      lockedFields: initialData,
      aiFillAllowed: [
        { fieldName: "name", authority: "FULL_AUTHORITY" },
        { fieldName: "description", authority: "FULL_AUTHORITY" }
      ]
    };
  }

  const lockedFields: Record<string, any> = {};
  const aiFillAllowed: Array<{ fieldName: string; authority: AIAuthority; description?: string }> = [];

  typeConfig.fields.forEach(field => {
    if (field.source === 'engine') {
      lockedFields[field.fieldName] = initialData[field.fieldName] ?? "(Engine Calculated)";
    } else {
      aiFillAllowed.push({ 
        fieldName: field.fieldName, 
        authority: field.aiAuthority || "FULL_AUTHORITY",
        description: field.description
      });
    }
  });

  // Also include initial data that wasn't in config but is provided as "Locked"
  Object.keys(initialData).forEach(key => {
    if (!(key in lockedFields) && !aiFillAllowed.some(f => f.fieldName === key)) {
      lockedFields[key] = initialData[key];
    }
  });

  return {
    entityType,
    context,
    lockedFields,
    aiFillAllowed,
    referenceOptions: getReferenceDBSummary("entityPopulator")
  };
}

/**
 * CRITICAL INVARIANT:
 * This AI has NO access to live world state
 * It may only reference the Common Reference DB
 * The engine must validate and approve all proposals before creating entities
 */
