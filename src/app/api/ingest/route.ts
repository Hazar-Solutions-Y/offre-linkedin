import { NextRequest, NextResponse } from "next/server";
import { ingest } from "@/lib/ingest";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const newerThanDays = typeof body.newerThanDays === "number" ? body.newerThanDays : 30;
  const maxResults = typeof body.maxResults === "number" ? body.maxResults : 200;

  try {
    const result = await ingest({ newerThanDays, maxResults });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
