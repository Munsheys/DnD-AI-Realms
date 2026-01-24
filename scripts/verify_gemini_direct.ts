// 1. Load env before imports
import * as dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

async function verifyGemini() {
    console.log("=== Direct Gemini Verification ===");
    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    
    // 2. Dynamic import to avoid early process.env access in modelMap
    const { callGemini } = await import('../lib/llm/geminiClient');
    
    if (!apiKey) {
        console.error("❌ GOOGLE_GENERATIVE_AI_API_KEY is missing from .env.local");
        process.exit(1);
    }

    console.log(`✅ API Key detected (starts with: ${apiKey.slice(0, 4)}...)`);
    console.log(`✅ Target Model: ${process.env.GEMINI_MODEL || "gemini-1.5-flash"}`);

    try {
        console.log("Sending test prompt to Gemini...");
        const result = await callGemini({
            model: "gemini-test",
            prompt: "Is the D&D Engine integration working? Reply with 'SYSTEM_INTEGRITY_CONFIRMED' if you receive this.",
            temperature: 0.7
        });

        console.log("--- BATTLE REPORT ---");
        console.log(`Provider: Gemini`);
        console.log(`Response: ${result.text}`);
        console.log(`Tokens Used: ${result.tokensUsed}`);
        console.log(`Duration: ${result.durationMs}ms`);
        console.log("----------------------");

        if (result.text.includes("SYSTEM_INTEGRITY_CONFIRMED")) {
            console.log("✅ GEMINI INTEGRATION VERIFIED SUCCESSFULLY");
        } else {
            console.log("ℹ️ Gemini responded, but expected keyword was missing. Response was: " + result.text);
        }
    } catch (e: any) {
        console.error(`❌ Gemini Call Failed: ${e.message}`);
        if (e.cause) console.error("Cause:", e.cause);
        if (e.stack) console.error("Stack:", e.stack);
        process.exit(1);
    }
}

verifyGemini();
