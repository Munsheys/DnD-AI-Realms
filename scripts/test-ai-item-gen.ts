
import { prepareEntityPopulatorInput, compileEntityPopulatorPrompt } from "@/lib/llm/entityPopulatorService";
import { generateText } from "ai";
import { openai } from "@ai-sdk/openai"; 
import { getEngineConfig } from "@/lib/db/engineConfig";
// Mock getEngineConfig for standalone test if needed, or rely on live DB if env loaded

async function testGen() {
  console.log("Testing AI Weapon Generation with Actions...");

  // 1. Manually construct input (simulating what the UI/Engine sends)
  // We need to fetch the real engine config first or mock it to have ITEM.actions
  // Since we are running with --env-file, we can try to fetch real config:
  
  // Actually, prepareEntityPopulatorInput checks the DB for 'lockedFields' etc.
  // Let's just simulate the prompt construction part which is the critical "Is AI told to do this?" part.
  
  const mockConfig = {
      configs: {
          ITEM: {
              entityType: "ITEM",
              fields: [
                  { fieldName: "name", source: "ai", description: "Name" },
                  { fieldName: "actions", source: "engine", aiAuthority: "SUGGEST_ENGINE", description: "Child Action Entities" }
              ]
          }
      }
  };

  // We'll skip the real DB fetch and just test the Prompt Compilation logic? 
  // No, we want to see if the AI *actually* outputs valid JSON with actions.
  // So we need to hit the real LLM.
  
  const input = {
      entityType: "ITEM",
      context: "A legendary flaming greatsword forged by fire giants.",
      lockedFields: { itemType: "weapon" },
      aiFillAllowed: [
          { fieldName: "name", authority: "FULL_AUTHORITY", description: "Name" },
          { fieldName: "actions", authority: "SUGGEST_ENGINE", description: "Actions (Link to 'standard_melee_strike' or create new)" }
      ],
      referenceOptions: {
          actions: [
              { id: "standard_melee_strike", name: "Standard Strike", description: "Basic hit" },
              { id: "cleave_strike", name: "Cleave", description: "Hit multiple" }
          ]
      }
  };

  // Compile the prompt manually as if service did it
  const prompt = `
    You are the Entity Populator.
    Generate a ITEM entity.
    Context: ${input.context}
    
    [LOCKED MECHANICS]
    ${JSON.stringify(input.lockedFields, null, 2)}
    
    [FIELDS YOU MUST FILL]
    ${JSON.stringify(input.aiFillAllowed, null, 2)}

    [REFERENCE LIBRARY (USE AS OPTIONS)]
    ${JSON.stringify(input.referenceOptions, null, 2)}

    [RULES]
    1. Output valid JSON only.
    2. For 'actions', prefer using linkedActionId="standard_melee_strike" if appropriate, or invent new if specific.
  `;

  console.log("Sending Prompt to AI...");
  // Using a lightweight model for test if possible, or just standard
  try {
      const result = await generateText({
          model: openai("gpt-4o"), // or whatever is default
          prompt: prompt,
          temperature: 0.7
      });
      
      console.log("AI Output:");
      console.log(result.text);
  } catch (e) {
      console.error("AI Generation failed (likely no API key in this context?):", e);
      // If we can't hit AI, we verify the Prompt Structure instead.
      console.log("Generated Prompt for verification:\n", prompt);
  }
}

testGen().catch(console.error);
