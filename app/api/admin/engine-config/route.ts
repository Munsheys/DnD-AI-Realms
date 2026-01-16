import { NextResponse } from "next/server";
import { getEngineConfig, saveEngineConfig } from "@/lib/db/engineConfig";
import { EngineAIConfig } from "@/lib/types/engineConfig";
import fs from "fs";
import path from "path";

export async function GET() {
  try {
    let data = await getEngineConfig();
    
    if (!data) {
      // Fallback to local JSON seeding if DB is empty
      const localPath = path.join(process.cwd(), "lib/data/engine-gen-config.json");
      if (fs.existsSync(localPath)) {
        data = JSON.parse(fs.readFileSync(localPath, "utf-8"));
        if (data) {
          await saveEngineConfig(data);
        }
      }
    }

    if (!data) {
      return NextResponse.json({ success: false, error: "Initialization failed" }, { status: 500 });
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
