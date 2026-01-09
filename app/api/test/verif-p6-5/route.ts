import { NextResponse } from "next/server";
import { runVerificationPhase6_5 } from "@/lib/game/verificationPhase6_5";

export async function GET() {
  try {
    const results = await runVerificationPhase6_5();
    const success = results.every(r => r.success);
    
    return NextResponse.json({
      phase: "6.5",
      version: "1.0.0",
      success,
      results
    });
  } catch (error: any) {
    console.error("[VERIF-P6.5] Error:", error);
    return NextResponse.json({ 
      error: error.message,
      stack: error.stack 
    }, { status: 500 });
  }
}
