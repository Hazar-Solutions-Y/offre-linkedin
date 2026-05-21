"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { relativeDate } from "@/lib/format";

interface CvMeta {
  summary: string | null;
  headline: string | null;
  experiencesCount: number | null;
  highlightedProjectsCount: number | null;
  generatedAt: string | null;
  sizeBytes: number | null;
}

interface Props {
  offerId: string;
  initial: CvMeta;
  hasExisting: boolean;
}

export default function CvSection({ offerId, initial, hasExisting: hasExistingInit }: Props) {
  const [meta, setMeta] = useState<CvMeta>(initial);
  const [hasExisting, setHasExisting] = useState(hasExistingInit);
  const [busy, setBusy] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/offers/${offerId}/cv`, { method: "POST" });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? `Erreur ${res.status}`);
        return;
      }
      setMeta({
        summary: body.summary,
        headline: body.headline,
        experiencesCount: body.experiencesCount,
        highlightedProjectsCount: body.highlightedProjectsCount,
        generatedAt: body.generatedAt,
        sizeBytes: body.sizeBytes,
      });
      setHasExisting(true);
      startTransition(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Supprimer le CV généré pour cette offre ?")) return;
    await fetch(`/api/offers/${offerId}/cv`, { method: "DELETE" });
    setMeta({ summary: null, headline: null, experiencesCount: null, highlightedProjectsCount: null, generatedAt: null, sizeBytes: null });
    setHasExisting(false);
    startTransition(() => router.refresh());
  }

  return (
    <section className="mt-10">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
          CV adapté
        </h2>
        {hasExisting && meta.generatedAt && (
          <span className="font-mono text-[10px] text-stone-600">
            Généré {relativeDate(meta.generatedAt)}
          </span>
        )}
      </div>

      {!hasExisting && !busy && !error && (
        <div className="mt-2 rounded-lg border border-dashed border-stone-800 p-5">
          <p className="text-sm text-stone-300">
            Génère un CV PDF adapté à cette offre, basé sur tes vraies données (entreprise, dates, rôles immuables).
          </p>
          <p className="mt-1 text-xs text-stone-500">
            L&apos;IA réordonne tes expériences, sélectionne tes skills pertinents, et rédige un résumé ciblé.
          </p>
          <button
            type="button"
            onClick={generate}
            className="mt-3 rounded-md bg-amber-500 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-amber-400 transition-colors"
          >
            Générer le CV adapté
          </button>
        </div>
      )}

      {busy && (
        <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/5 p-5">
          <div className="flex items-center gap-2 text-sm text-amber-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" aria-hidden />
            L&apos;IA adapte ton CV à cette offre… (5-10 sec)
          </div>
        </div>
      )}

      {error && (
        <div className="mt-2 rounded-lg border border-rose-500/40 bg-rose-500/5 p-4 text-sm text-rose-200">
          {error}
          <div className="mt-2">
            <button
              type="button"
              onClick={generate}
              className="text-xs underline hover:text-rose-100"
            >
              Réessayer
            </button>
          </div>
        </div>
      )}

      {hasExisting && !busy && (
        <div className="mt-2 rounded-lg border border-stone-800 bg-stone-900/40 p-5">
          {meta.headline && (
            <p className="font-mono text-[11px] uppercase tracking-wider text-amber-400">
              {meta.headline}
            </p>
          )}
          {meta.summary && (
            <p className="mt-2 text-sm leading-relaxed text-stone-300">{meta.summary}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-stone-500">
            {meta.experiencesCount != null && (
              <span>{meta.experiencesCount} expérience{meta.experiencesCount > 1 ? "s" : ""}</span>
            )}
            {meta.highlightedProjectsCount != null && meta.highlightedProjectsCount > 0 && (
              <span>{meta.highlightedProjectsCount} mission{meta.highlightedProjectsCount > 1 ? "s" : ""} en avant</span>
            )}
            {meta.sizeBytes != null && (
              <span className="font-mono">{(meta.sizeBytes / 1024).toFixed(1)} KB</span>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a
              href={`/api/offers/${offerId}/cv`}
              className="rounded-md bg-amber-500 px-3 py-1.5 text-xs font-medium text-stone-950 hover:bg-amber-400 transition-colors"
            >
              Télécharger PDF
            </a>
            <button
              type="button"
              onClick={generate}
              disabled={pending}
              className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20 transition-colors"
            >
              Régénérer
            </button>
            <button
              type="button"
              onClick={remove}
              className="text-xs text-stone-500 hover:text-stone-300 transition-colors"
            >
              Supprimer
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
