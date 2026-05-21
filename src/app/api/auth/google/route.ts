import { NextResponse } from "next/server";
import { getAuthUrl } from "@/lib/gmail";

export const runtime = "nodejs";

export async function GET() {
  try {
    const url = getAuthUrl();
    return NextResponse.redirect(url);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
