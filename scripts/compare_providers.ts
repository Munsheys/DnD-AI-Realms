
import * as dotenv from "dotenv";
import * as path from "path";

// Load environment variables from .env.local
dotenv.config({ path: path.join(process.cwd(), ".env.local") });

// Use dynamic imports to ensure env vars are loaded
async function runComparison() {
    console.log("=== LLM PROVIDER COMPARISON REPORT ===");
    
    // We import specifically to ensure we use the updated dispatcher
    const { classifyIntent } = await import("../lib/llm/intentClassifierService");
    
    const testInput = {
        playerText: "I unsheathe my dagger and lunge at the goblin's throat!",
        knownEntities: ["goblin_1", "goblin_archers"],
        sceneId: "dungeon_entrance"
    };

    console.log(`\nTest Case: "${testInput.playerText}"`);

    // 1. Test Ollama
    console.log("\n[OLLAMA] Running...");
    try {
        const ollamaStart = Date.now();
        const ollamaResult = await classifyIntent(testInput, { provider: "ollama" });
        const ollamaDuration = Date.now() - ollamaStart;
        console.log("Result:", JSON.stringify(ollamaResult, null, 2));
        console.log(`Duration: ${ollamaDuration}ms`);
    } catch (e: any) {
        console.error("Ollama Error:", e.message);
    }

    // 2. Test Gemini
    console.log("\n[GEMINI] Running...");
    try {
        const geminiStart = Date.now();
        const geminiResult = await classifyIntent(testInput, { provider: "gemini" });
        const geminiDuration = Date.now() - geminiStart;
        console.log("Result:", JSON.stringify(geminiResult, null, 2));
        console.log(`Duration: ${geminiDuration}ms`);
    } catch (e: any) {
        console.error("Gemini Error:", e.message);
    }
    
    console.log("\n=== REPORT COMPLETE ===");
}

runComparison().catch(console.error);
