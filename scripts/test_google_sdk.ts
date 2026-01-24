
import { GoogleGenerativeAI } from "@google/generative-ai";
import * as dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.join(process.cwd(), ".env.local") });

async function run() {
    const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GENERATIVE_AI_API_KEY || "");
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    try {
        const result = await model.generateContent("Hello!");
        console.log("Direct SDK Success:", result.response.text());
    } catch (e: any) {
        console.error("Direct SDK Failure:", e.message);
        if (e.status) console.log("Status:", e.status);
    }
}

run();
