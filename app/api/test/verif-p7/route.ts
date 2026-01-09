import { NextResponse } from "next/server";
import { runVerificationPhase7 } from "@/lib/game/verificationPhase7";

export async function GET() {
  try {
    const results = await runVerificationPhase7();
    const success = results.every(r => r.success);
    
    return NextResponse.json({
      phase: "7",
      version: "1.0.0",
      success,
      results
    });
  } catch (error: any) {
    console.error("[VERIF-P7] Error:", error);
    return NextResponse.json({ 
      error: error.message,
      stack: error.stack 
    }, { status: 500 });
  }
}
