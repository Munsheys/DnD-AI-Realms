import { NextResponse } from "next/server";
import { runVerificationPhase2 } from "@/lib/game/verificationPhase2";

export async function GET() {
  try {
    const results = await runVerificationPhase2();
    return NextResponse.json({ 
      phase: "Phase 2: Scene Manager & World Structure",
      results 
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
