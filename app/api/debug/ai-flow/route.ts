import { NextRequest, NextResponse } from "next/server";
import { getAIFlowTrace, getAllAIFlowTraces } from "@/lib/types/aiTelemetry";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const turnId = searchParams.get("turnId");
  const campaignId = searchParams.get("campaignId");

  try {
    if (turnId) {
      // Get specific turn trace
      const trace = getAIFlowTrace(turnId);
      if (!trace) {
        return NextResponse.json({ error: "Turn not found" }, { status: 404 });
      }
      return NextResponse.json(trace);
    } else if (campaignId) {
      // Get all traces for campaign
      const traces = getAllAIFlowTraces(campaignId);
      return NextResponse.json({ traces });
    } else {
      // Get all traces
      const traces = getAllAIFlowTraces();
      return NextResponse.json({ traces });
    }
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
