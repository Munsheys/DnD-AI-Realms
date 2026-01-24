
import * as dotenv from "dotenv";
import * as path from "path";
import { generateText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";

dotenv.config({ path: path.join(process.cwd(), ".env.local") });

async function run() {
    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    console.log("API Key length:", apiKey?.length);
    
    const google = createGoogleGenerativeAI({
        apiKey: apiKey,
    });

    console.log("--- TEST 1: Minimal (No System) ---");
    try {
        const result = await generateText({
            model: google("gemini-1.5-flash"),
            prompt: "Say 'Hello, I am Gemini'",
        });
        console.log("Success 1:", result.text);
    } catch (e: any) {
        console.error("Failure 1:", e.message);
    }

    console.log("\n--- TEST 2: With System ---");
    try {
        const result = await generateText({
            model: google("gemini-1.5-flash"),
            system: "You are a polite assistant.",
            prompt: "Say 'Hello, I am Gemini'",
        });
        console.log("Success 2:", result.text);
    } catch (e: any) {
        console.error("Failure 2:", e.message);
    }
    
    console.log("\n--- TEST 3: Different Model (1.5 Pro) ---");
    try {
        const result = await generateText({
            model: google("gemini-1.5-pro"),
            prompt: "Say 'Hello, I am Gemini Pro'",
        });
        console.log("Success 3:", result.text);
    } catch (e: any) {
        console.error("Failure 3:", e.message);
    }
}

run();
