
import * as dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.join(process.cwd(), ".env.local") });

async function listModels() {
    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!apiKey) {
        console.error("API Key missing");
        return;
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;

    try {
        const res = await fetch(url);
        const data = await res.json();
        
        if (data.error) {
            console.error("API Error:", JSON.stringify(data.error, null, 2));
            return;
        }

        console.log("Available Models:");
        data.models.forEach((m: any) => {
            console.log(`- ${m.name} (${m.displayName}) - Methods: ${m.supportedGenerationMethods.join(", ")}`);
        });
    } catch (e: any) {
        console.error("Fetch Error:", e.message);
    }
}

listModels();
