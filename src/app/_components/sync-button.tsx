"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type Result = {
  created: number;
  skipped: number;
  failed: number;
};

export default function SyncButton({ disabled }: { disabled?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function onClick() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/ingest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ newerThanDays: 30, maxResults: 200 }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? "Erreur inconnue");
        return;
      }
      setResult({
        created: body.offersCreated ?? 0,
        skipped: body.offersSkipped ?? 0,
        failed: body.offersFailed ?? 0,
      });
      startTransition(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {result && !pending && !busy && (
        <span className="font-mono text-[11px] text-emerald-400">
          +{result.created} nouvelle{result.created !== 1 ? "s" : ""}
          {result.skipped > 0
            ? `, ${result.skipped} déjà connue${result.skipped !== 1 ? "s" : ""}`
            : ""}
          {result.failed > 0
            ? `, ${result.failed} erreur${result.failed !== 1 ? "s" : ""}`
            : ""}
        </span>
      )}
      {error && <span className="font-mono text-[11px] text-rose-400">{error}</span>}
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || pending || busy}
        className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
      >
        {busy || pending ? "Sync…" : "Sync Gmail"}
      </button>
    </div>
  );
}
