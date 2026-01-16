import { NextRequest, NextResponse } from "next/server";
import { activeSchedulers } from "@/lib/llm/schedulerStore";
import { TempCampaignManager } from "../../../../../lib/game/tempCampaignManager";

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const campaignId = searchParams.get("campaignId");

    if (!campaignId || !activeSchedulers.has(campaignId)) {
        return NextResponse.json({ error: "Scheduler not found" }, { status: 404 });
    }

    const scheduler = activeSchedulers.get(campaignId)!;
    
    // Hacky way to access internal state for visualization since we didn't expose a getter
    // In production, Scheduler would have a public getState() method
    const serviceStates: any = {};
    (scheduler as any).context.services.forEach((val: any, key: string) => {
        serviceStates[key] = val;
    });

    return NextResponse.json({
        services: serviceStates,
        availableData: Array.from((scheduler as any).context.availableData.keys())
    });
}

export async function POST(req: NextRequest) {
    const body = await req.json();
    const { campaignId, action } = body;
    
    if (!campaignId || !activeSchedulers.has(campaignId)) {
        return NextResponse.json({ error: "Scheduler not found" }, { status: 404 });
    }

    if (action === "destroy") {
        activeSchedulers.delete(campaignId);
        TempCampaignManager.destroy(campaignId);
        return NextResponse.json({ success: true, message: "Sandbox destroyed" });
    }
    
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
