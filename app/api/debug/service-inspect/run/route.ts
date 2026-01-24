import { NextRequest, NextResponse } from "next/server";
import { AIServiceId } from "@/lib/llm/aiServiceRegistry";
import { EngineSystemId } from "@/lib/engine/engineRegistry";
import { GameState } from "@/lib/types/game";
import { getEngineConfig } from "@/lib/db/engineConfig";
import { runUnifiedService } from "@/lib/engine/unifiedServiceRunner";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { serviceId, input, gameState, options, provider } = body;

        if (!serviceId) {
            return NextResponse.json({ success: false, error: "Invalid Service ID" }, { status: 400 });
        }

        // Fetch engine config to check allowances
        const engineConfig = await getEngineConfig();
        const allowed = engineConfig?.allowedProviders || { ollama: true, gemini: false };
        
        // Finalize provider (Fallback to ollama if gemini is requested but not allowed)
        const effectiveProvider = (provider === "gemini" && !allowed.gemini) ? "ollama" : (provider || "ollama");

        // Use the Unified Service Runner to handle orchestration and dependencies
        const unifiedResult = await runUnifiedService(
            serviceId as AIServiceId | EngineSystemId,
            input,
            gameState as GameState,
            {
                provider: effectiveProvider,
                promptOverride: options?.promptOverride,
                systemOverride: options?.systemOverride
            }
        );

        return NextResponse.json({
            success: true,
            executionLog: unifiedResult.results,
            finalData: unifiedResult.finalData
        });

    } catch (error: any) {
        console.error("[SERVICE_INSPECT] Error:", error.message);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
