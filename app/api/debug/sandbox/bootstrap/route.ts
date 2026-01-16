// Sandbox Bootstrap Route - Create ephemeral worlds
import { NextRequest, NextResponse } from "next/server";
import { TempCampaignManager } from "../../../../../lib/game/tempCampaignManager";
import { AIScheduler } from "@/lib/llm/aiScheduler";
import { AI_BOOTSTRAP_GRAPH } from "@/lib/llm/aiServiceRegistry";
import { runAIServiceAdapter } from "@/lib/llm/aiServiceRunner";

import { activeSchedulers } from "@/lib/llm/schedulerStore";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { baseState } = body;

        // 1. Create Ephemeral World
        const campaign = TempCampaignManager.create(baseState);
        
        // 2. Initialize Scheduler
        const scheduler = new AIScheduler(campaign.campaignId, {
            // Initial data available to AI
            sceneDraft: null,
            entitiesResolved: null,
            narration: null
        });
        
        // 3. Register Runners using Real Adapter
        const registerRealRunner = (id: any) => {
            scheduler.registerRunner(id, async (input) => {
                // Pass the temp campaign state as context
                const currentState = TempCampaignManager.get(campaign.campaignId)!;
                return runAIServiceAdapter(id, input, currentState);
            });
        };

        registerRealRunner("scene-generator");
        registerRealRunner("entity-populator");
        registerRealRunner("world-narrator");
        
        activeSchedulers.set(campaign.campaignId, scheduler);

        // 4. Run Bootstrap Graph
        // We trigger the scheduler but don't wait for full completion to return the campaign ID
        // The client will poll the scheduler state
        scheduler.run(); 

        return NextResponse.json({ 
            success: true, 
            campaignId: campaign.campaignId,
            mode: "SANDBOX_BOOTSTRAP"
        });

    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
