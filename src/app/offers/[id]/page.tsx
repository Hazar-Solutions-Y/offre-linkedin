import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import {
  STATUS_LABEL,
  STATUS_STYLE,
  SOURCE_LABEL,
  CONTRACT_LABEL,
  absoluteDate,
  formatTjm,
} from "@/lib/format";
import StatusControls from "./_status-controls";
import NotesWithAi from "./_notes-with-ai";
import CvSection from "./_cv-section";
import FieldOverrides from "./_field-overrides";
import EmailBody from "./_email-body";

export const dynamic = "force-dynamic";

export default async function OfferDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const offer = await prisma.offer.findUnique({
    where: { id },
    include: {
      generatedCv: {
        select: {
          summary: true,
          tailorJson: true,
          updatedAt: true,
          pdfBlob: true,
        },
      },
    },
  });
  if (!offer) notFound();

  let cvInitial = {
    summary: null as string | null,
    headline: null as string | null,
    experiencesCount: null as number | null,
    highlightedProjectsCount: null as number | null,
    generatedAt: null as string | null,
    sizeBytes: null as number | null,
  };
  if (offer.generatedCv) {
    try {
      const tailored = JSON.parse(offer.generatedCv.tailorJson) as {
        headline?: string;
        experiences?: unknown[];
        highlightedProjects?: unknown[];
      };
      cvInitial = {
        summary: offer.generatedCv.summary,
        headline: tailored.headline ?? null,
        experiencesCount: Array.isArray(tailored.experiences) ? tailored.experiences.length : null,
        highlightedProjectsCount: Array.isArray(tailored.highlightedProjects) ? tailored.highlightedProjects.length : null,
        generatedAt: offer.generatedCv.updatedAt.toISOString(),
        sizeBytes: offer.generatedCv.pdfBlob.length,
      };
    } catch {
      cvInitial.summary = offer.generatedCv.summary;
      cvInitial.generatedAt = offer.generatedCv.updatedAt.toISOString();
    }
  }

  let tags: string[] = [];
  try {
    tags = JSON.parse(offer.tags) as string[];
  } catch {
    tags = [];
  }

  const meta = [
    offer.company,
    SOURCE_LABEL[offer.source] ?? offer.source,
    offer.contractType ? CONTRACT_LABEL[offer.contractType] ?? offer.contractType : null,
    offer.location,
    offer.remote,
  ].filter(Boolean);

  const stats: Array<[string, string | null, boolean]> = [
    ["TJM", formatTjm(offer.tjmMin, offer.tjmMax), true],
    ["Contrat", offer.contractType ? CONTRACT_LABEL[offer.contractType] ?? offer.contractType : null, false],
    ["Lieu", offer.location, false],
    ["Remote", offer.remote, false],
  ];
  const visibleStats = stats.filter(([, value]) => Boolean(value));

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <Link
        href="/offers"
        className="text-xs text-stone-500 hover:text-stone-300 transition-colors"
      >
        ← Offres
      </Link>

      <header className="mt-4 flex items-start gap-3">
        <span
          className={`mt-1 inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${STATUS_STYLE[offer.status] ?? STATUS_STYLE.new}`}
        >
          {STATUS_LABEL[offer.status] ?? offer.status}
        </span>
        <h1 className="text-xl font-semibold leading-tight tracking-tight">{offer.title}</h1>
      </header>

      {meta.length > 0 && (
        <p className="mt-2 text-sm text-stone-400">{meta.join(" · ")}</p>
      )}
      <p className="mt-1 font-mono text-[11px] tabular-nums text-stone-600">
        Reçu {absoluteDate(offer.receivedAt)}
      </p>

      {visibleStats.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {visibleStats.map(([label, value, mono]) => (
            <Stat key={label} label={label} value={value as string} mono={mono} />
          ))}
        </div>
      )}

      <FieldOverrides offerId={offer.id} contractType={offer.contractType} />

      <section className="mt-8 overflow-hidden rounded-lg border border-stone-800 bg-stone-900/30">
        <header className="flex items-baseline justify-between gap-4 border-b border-stone-800/70 bg-stone-950/40 px-5 py-3">
          <h2 className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
            Email original
          </h2>
          {offer.gmailUrl ? (
            <a
              href={offer.gmailUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-400 hover:text-amber-300 transition-colors"
            >
              Ouvrir dans Gmail
              <span aria-hidden>↗</span>
            </a>
          ) : null}
        </header>

        <div className="px-5 py-4">
          <div className="flex items-baseline gap-3">
            <span className="font-mono text-[10px] uppercase tracking-wider text-stone-600">
              Sujet
            </span>
            <p className="break-words text-sm font-medium text-stone-100">{offer.rawSubject}</p>
          </div>

          {offer.rawBodySnippet ? (
            <div className="mt-4 border-t border-stone-800/70 pt-4">
              <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-stone-600">
                Contenu
              </div>
              <EmailBody text={offer.rawBodySnippet} />
            </div>
          ) : null}
        </div>
      </section>

      {tags.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {tags.map((t) => (
            <span
              key={t}
              className="rounded border border-stone-700/70 bg-stone-900/40 px-2 py-0.5 font-mono text-[10px] text-stone-400"
            >
              {t}
            </span>
          ))}
        </div>
      ) : null}

      <StatusControls offerId={offer.id} status={offer.status} />
      <CvSection offerId={offer.id} initial={cvInitial} hasExisting={Boolean(offer.generatedCv)} />
      <NotesWithAi offerId={offer.id} initialNotes={offer.notes ?? ""} />
    </div>
  );
}

function Stat({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-lg border border-stone-800 bg-stone-900/30 px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-stone-500">{label}</div>
      <div className={`mt-1 text-sm text-stone-100 ${mono ? "font-mono tabular-nums" : ""}`}>
        {value}
      </div>
    </div>
  );
}
