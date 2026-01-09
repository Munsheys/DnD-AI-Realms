import { NextRequest, NextResponse } from "next/server";
import { runSystemValidation } from "@/lib/game/systemValidation";

export async function GET(req: NextRequest) {
  try {
    const results = await runSystemValidation();
    return NextResponse.json(results);
  } catch (error: any) {
    return NextResponse.json({ 
      success: false, 
      error: error.message, 
      stack: error.stack 
    }, { status: 500 });
  }
}
