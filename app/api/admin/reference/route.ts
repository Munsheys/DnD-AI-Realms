import { NextRequest, NextResponse } from "next/server";
import { saveReferenceEntity, getReferenceEntitiesByType, deleteReferenceEntity, fetchFullReferenceDB } from "@/lib/db/reference";
import { refreshReferenceDB } from "@/lib/game/commonReferenceDB";
import { ReferenceEntityType, BaseReferenceTemplate } from "@/lib/types/commonReference";

/**
 * GET /api/admin/reference?type=[type]
 * Returns all entities of a type, or full DB if no type.
 */
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") as ReferenceEntityType | null;

    try {
        if (type) {
            const data = await getReferenceEntitiesByType(type);
            return NextResponse.json({ success: true, data });
        } else {
            const data = await fetchFullReferenceDB();
            return NextResponse.json({ success: true, data });
        }
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}

/**
 * POST /api/admin/reference
 * Saves or updates an entity.
 */
export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { type, data } = body as { type: ReferenceEntityType; data: BaseReferenceTemplate };

        if (!type || !data) {
            return NextResponse.json({ success: false, error: "Missing type or data" }, { status: 400 });
        }

        await saveReferenceEntity(type, data);
        await refreshReferenceDB(); // Update the singleton cache

        return NextResponse.json({ success: true });
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}

/**
 * DELETE /api/admin/reference?type=[type]&id=[id]
 */
export async function DELETE(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") as ReferenceEntityType;
    const id = searchParams.get("id");

    if (!type || !id) {
        return NextResponse.json({ success: false, error: "Missing type or id" }, { status: 400 });
    }

    try {
        await deleteReferenceEntity(type, id);
        await refreshReferenceDB();
        return NextResponse.json({ success: true });
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}
