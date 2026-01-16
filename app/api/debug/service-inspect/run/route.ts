
import { NextRequest, NextResponse } from "next/server";
import { runAIServiceAdapter } from "@/lib/llm/aiServiceRunner";
import { runEngineSystemAdapter } from "@/lib/engine/engineRunner";
import { AI_SERVICE_REGISTRY, AIServiceId, AIDataKey } from "@/lib/llm/aiServiceRegistry";
import { ENGINE_SYSTEM_REGISTRY, EngineSystemId } from "@/lib/engine/engineRegistry";
import { GameState } from "@/lib/types/game";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { serviceId, input, gameState, options } = body;

        if (!serviceId) {
            return NextResponse.json({ success: false, error: "Invalid Service ID" }, { status: 400 });
        }

        const registry = AI_SERVICE_REGISTRY;
        const targetService = registry[serviceId as AIServiceId];
        
        // 1. Resolve Dependencies
        // For the inspector, we'll run required services sequentially if they are missing from input
        const currentData = { ...input };
        const executionLog: { serviceId: string; status: string; output?: any; debug?: any }[] = [];

        const resolveDependencies = async (id: string) => {
            let spec: any = AI_SERVICE_REGISTRY[id as AIServiceId];
            if (!spec) spec = ENGINE_SYSTEM_REGISTRY[id as EngineSystemId];
            if (!spec) return;
            
            // Check if we already have the data
            const hasAllData = spec.requires.every(key => currentData[key] !== undefined);
            if (hasAllData) return;

            // Run prerequisites
            for (const reqKey of (spec.requires as AIDataKey[])) {
                if (currentData[reqKey] === undefined) {
                    // Find a service that provides this
                    const aiProvider = Object.values(AI_SERVICE_REGISTRY).find(s => s.provides.includes(reqKey));
                    if (aiProvider) {
                        await runStep(aiProvider.id);
                        continue;
                    }

                    const engineProvider = Object.values(ENGINE_SYSTEM_REGISTRY).find(s => s.provides.includes(reqKey));
                    if (engineProvider) {
                        await runStep(engineProvider.id);
                    }
                }
            }
        };

        const runStep = async (id: string) => {
            await resolveDependencies(id);
            
            console.log(`[SERVICE_INSPECT] Running ${id}...`);
            const start = Date.now();
            
            try {
                // Apply prompt override ONLY to the target service
                const runOptions = id === serviceId ? options : {};
                
                let result;
                
                // Check if it's an Engine System
                if (ENGINE_SYSTEM_REGISTRY[id as EngineSystemId]) {
                    result = await runEngineSystemAdapter(id as EngineSystemId, currentData, gameState as GameState, runOptions);
                } else {
                    // Default to AI Service
                    result = await runAIServiceAdapter(id as AIServiceId, currentData, gameState as GameState, runOptions);
                }
                
                // Merge into current data
                Object.assign(currentData, result);
                
                executionLog.push({
                    serviceId: id,
                    status: "SUCCESS",
                    output: result,
                    debug: result._debug || { durationMs: Date.now() - start }
                });
            } catch (e: any) {
                executionLog.push({
                    serviceId: id,
                    status: "ERROR",
                    output: e.message
                });
                throw e; // Stop sequence on error
            }
        };

        // Start the chain
        await runStep(serviceId as AIServiceId);

        return NextResponse.json({
            success: true,
            executionLog,
            finalData: currentData
        });

    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
