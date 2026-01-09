import { NextResponse } from "next/server";
import { runVerificationPhase1 } from "@/lib/game/verificationPhase1";

export async function GET() {
  try {
    const results = await runVerificationPhase1();
    return NextResponse.json({ 
      phase: "Phase 1: AI Authority & Signal Validation",
      results 
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
