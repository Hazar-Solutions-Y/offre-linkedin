import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  streamSuggestion,
  SUGGESTION_KINDS,
  type SuggestionKind,
  type SuggestionOptions,
  type SuggestionLength,
} from "@/lib/ai";

const ALLOWED_LENGTHS: SuggestionLength[] = ["short", "standard", "long"];

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const kind = body.kind as SuggestionKind | undefined;

  if (!kind || !SUGGESTION_KINDS.includes(kind)) {
    return NextResponse.json({ error: "invalid_kind" }, { status: 400 });
  }

  const options: SuggestionOptions = {};
  if (typeof body.length === "string" && ALLOWED_LENGTHS.includes(body.length as SuggestionLength)) {
    options.length = body.length as SuggestionLength;
  }
  if (typeof body.focus === "string") {
    options.focus = body.focus.slice(0, 400); // soft cap to keep prompts sane
  }

  const offer = await prisma.offer.findUnique({ where: { id } });
  if (!offer) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const encoder = new TextEncoder();
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of streamSuggestion(
          kind,
          {
            title: offer.title,
            company: offer.company,
            rawSubject: offer.rawSubject,
            rawBodySnippet: offer.rawBodySnippet,
            source: offer.source,
            contractType: offer.contractType,
            location: offer.location,
            remote: offer.remote,
            tjmMin: offer.tjmMin,
            tjmMax: offer.tjmMax,
          },
          options
        )) {
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        // Surface the error inline so the client can show it
        controller.enqueue(encoder.encode(`\n\n[ERREUR] ${message}`));
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
