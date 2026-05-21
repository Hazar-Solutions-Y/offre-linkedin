import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { tailorCv, type TailoredCv } from "@/lib/cv-tailor";
import { renderCvPdf } from "@/lib/cv-render";
import { profile } from "@/data/cv";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST /api/offers/[id]/cv
 *   Generates (or regenerates) the tailored CV for this offer.
 *   Returns JSON metadata. The PDF blob is stored in DB.
 *
 * GET /api/offers/[id]/cv
 *   Streams the stored PDF for download. 404 if not generated yet.
 *
 * DELETE /api/offers/[id]/cv
 *   Removes the stored tailored CV (offer keeps its base data).
 */

function safeFilename(company: string | null, offerTitle: string): string {
  const base = `${profile.name}_CV_${company ?? offerTitle}`
    .replace(/[^A-Za-z0-9_\- ]/g, "")
    .replace(/\s+/g, "_")
    .slice(0, 80);
  return `${base}.pdf`;
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const offer = await prisma.offer.findUnique({ where: { id } });
  if (!offer) return NextResponse.json({ error: "not_found" }, { status: 404 });

  try {
    const tailored: TailoredCv = await tailorCv({
      title: offer.title,
      company: offer.company,
      rawSubject: offer.rawSubject,
      rawBodySnippet: offer.rawBodySnippet,
      contractType: offer.contractType,
      location: offer.location,
      remote: offer.remote,
    });

    const pdfBuffer = await renderCvPdf(tailored);
    const pdfBytes = new Uint8Array(pdfBuffer);

    const saved = await prisma.generatedCv.upsert({
      where: { offerId: id },
      update: {
        summary: tailored.summary,
        tailorJson: JSON.stringify(tailored),
        pdfBlob: pdfBytes,
      },
      create: {
        offerId: id,
        summary: tailored.summary,
        tailorJson: JSON.stringify(tailored),
        pdfBlob: pdfBytes,
      },
    });

    return NextResponse.json({
      id: saved.id,
      summary: tailored.summary,
      headline: tailored.headline,
      experiencesCount: tailored.experiences.length,
      highlightedProjectsCount: tailored.highlightedProjects.length,
      generatedAt: saved.updatedAt,
      sizeBytes: pdfBytes.byteLength,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const cv = await prisma.generatedCv.findUnique({
    where: { offerId: id },
    select: {
      pdfBlob: true,
      offer: { select: { company: true, title: true } },
    },
  });
  if (!cv) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const filename = safeFilename(cv.offer.company, cv.offer.title);
  const body = new Uint8Array(cv.pdfBlob);
  return new Response(body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(body.byteLength),
      "Cache-Control": "no-store",
    },
  });
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  await prisma.generatedCv.deleteMany({ where: { offerId: id } });
  return NextResponse.json({ ok: true });
}
