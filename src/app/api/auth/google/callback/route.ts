import { NextRequest, NextResponse } from "next/server";
import { exchangeCode } from "@/lib/gmail";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const error = req.nextUrl.searchParams.get("error");
  const origin = req.nextUrl.origin;

  if (error) {
    return NextResponse.redirect(`${origin}/setup?error=${encodeURIComponent(error)}`);
  }
  if (!code) {
    return NextResponse.redirect(`${origin}/setup?error=missing_code`);
  }

  try {
    const { email } = await exchangeCode(code);
    return NextResponse.redirect(
      `${origin}/setup?connected=1${email ? `&email=${encodeURIComponent(email)}` : ""}`
    );
  } catch (err) {
    return NextResponse.redirect(
      `${origin}/setup?error=${encodeURIComponent(
        err instanceof Error ? err.message : String(err)
      )}`
    );
  }
}
