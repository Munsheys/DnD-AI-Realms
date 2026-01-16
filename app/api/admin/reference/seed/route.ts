import { NextRequest, NextResponse } from "next/server";
import { saveReferenceEntity } from "@/lib/db/reference";
import weaponsData from "@/lib/data/weapons.json";
import spellsData from "@/lib/data/spells.json";
import racesData from "@/lib/data/races.json";
import { WeaponTemplate, SpellTemplate, RaceTemplate } from "@/lib/types/commonReference";

export async function POST(req: NextRequest) {
    try {
        console.log("[SEED] Starting migration from JSON to Firestore...");
        
        let count = 0;

        for (const w of weaponsData as WeaponTemplate[]) {
            await saveReferenceEntity("weapon", w);
            count++;
        }

        for (const s of spellsData as SpellTemplate[]) {
            await saveReferenceEntity("spell", s);
            count++;
        }

        for (const r of racesData as RaceTemplate[]) {
            await saveReferenceEntity("race", r);
            count++;
        }

        return NextResponse.json({ success: true, count });
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}
