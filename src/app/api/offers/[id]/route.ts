import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

const ALLOWED_STATUSES = ["new", "interested", "applied", "replied", "declined", "archived"];

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));

  const data: Record<string, unknown> = {};
  if (typeof body.status === "string") {
    if (!ALLOWED_STATUSES.includes(body.status)) {
      return NextResponse.json({ error: "invalid_status" }, { status: 400 });
    }
    data.status = body.status;
  }
  if (typeof body.notes === "string") data.notes = body.notes;
  if (typeof body.tjmMin === "number" || body.tjmMin === null) data.tjmMin = body.tjmMin;
  if (typeof body.tjmMax === "number" || body.tjmMax === null) data.tjmMax = body.tjmMax;
  if (typeof body.contractType === "string" || body.contractType === null) data.contractType = body.contractType;

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "no_fields" }, { status: 400 });
  }

  try {
    const offer = await prisma.offer.update({ where: { id }, data });
    return NextResponse.json(offer);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 404 }
    );
  }
}
