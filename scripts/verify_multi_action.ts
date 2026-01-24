
import * as dotenv from "dotenv";
import * as path from "path";
dotenv.config({ path: path.join(process.cwd(), ".env.local") });

async function verifyMultiAction() {
    console.log("=== Multi-Action Economy Verification ===\n");

    // Dynamic imports to ensure dotenv is loaded first
    const { classifyIntent, mapToEngineIntents } = await import("../lib/llm/intentClassifierService");
    const { evaluateActionEconomy } = await import("../lib/game/actionGatekeeper");

    const mockState: any = {
        campaignId: "test-campaign",
        entities: {
            "player-1": { id: "player-1", name: "Valerius", type: "player", data: { userId: "user-1" } }
        },
        playerPositions: { "user-1": "loc-1" },
        activeCombats: {},
        phaseType: "SIMULTANEOUS",
        campaignSeed: { theme: "Dark Fantasy" }
    };

    const testInputs = [
        "I pull my hood down, taunt the guards, then throw a grenade at the crate and run away unnoticed",
        "I attack the guard, then I jump over the wall and then I attack him again",
        "I wave hello and sit on the bench"
    ];

    for (const input of testInputs) {
        console.log(`INPUT: "${input}"`);
        
        try {
            const serviceOutput = await classifyIntent({
                playerText: input,
                knownEntities: [],
                sceneId: "loc-1"
            }, { provider: "gemini" });

            const intents = mapToEngineIntents(serviceOutput, "player-1");
            const economy = evaluateActionEconomy(intents, mockState, "player-1");

            console.log("Decomposed Actions:");
            intents.forEach((intent, i) => {
                console.log(`  ${i+1}. [${intent.isFlavor ? 'FLAVOR' : 'MECHANICAL'}] ${intent.intent}: ${intent.actionText}`);
            });

            console.log("\nEconomy Result:");
            console.log(`  Allowed: ${economy.allowedIntents.length}`);
            console.log(`  Blocked: ${economy.blockedIntents.length}`);
            if (economy.blockedIntents.length > 0) {
                economy.blockedIntents.forEach(b => {
                    console.log(`  [BLOCKED] "${b.intent.actionText}" - Reason: ${b.reason}`);
                });
            }
        } catch (err: any) {
            console.error(`  [ERROR] ${err.message}`);
        }
        console.log("-------------------------------------------\n");
    }
}

verifyMultiAction().catch(console.error);
