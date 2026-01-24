import { NextResponse } from "next/server";
import { getEngineConfig, saveEngineConfig } from "@/lib/db/engineConfig";
import { EngineAIConfig, DEFAULT_ENGINE_CONFIG } from "@/lib/types/engineConfig";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const reset = searchParams.get("reset") === "true";

    let data = await getEngineConfig();
    
    if (!data || reset) {
      // Use hardcoded defaults if DB is empty or reset is requested
      data = DEFAULT_ENGINE_CONFIG;
      await saveEngineConfig(data);
    }

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body: EngineAIConfig = await req.json();
    await saveEngineConfig(body);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
