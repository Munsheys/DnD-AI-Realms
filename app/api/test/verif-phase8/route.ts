import { NextRequest, NextResponse } from "next/server";
import { runPhase8Verification } from "@/lib/game/verificationPhase8";

export async function GET(req: NextRequest) {
  try {
    const results = await runPhase8Verification();
    return NextResponse.json(results);
  } catch (error: any) {
    return NextResponse.json({ 
      success: false, 
      error: error.message, 
      stack: error.stack 
    }, { status: 500 });
  }
}
