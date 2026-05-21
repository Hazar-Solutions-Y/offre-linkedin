"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CONTRACT_LABEL } from "@/lib/format";

const CONTRACT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "", label: "— inconnu —" },
  { value: "freelance", label: CONTRACT_LABEL.freelance },
  { value: "cdi", label: CONTRACT_LABEL.cdi },
  { value: "cdd", label: CONTRACT_LABEL.cdd },
  { value: "portage", label: CONTRACT_LABEL.portage },
];

interface Props {
  offerId: string;
  contractType: string | null;
}

/**
 * Tiny inline editor for the parser fields that the user wants to
 * override when heuristics fail. For now: contract type. Easy to extend
 * to TJM / location / remote later.
 */
export default function FieldOverrides({ offerId, contractType }: Props) {
  const [value, setValue] = useState(contractType ?? "");
  const [saving, setSaving] = useState(false);
  const [savedTick, setSavedTick] = useState(false);
  const [, startTransition] = useTransition();
  const router = useRouter();

  async function onChange(next: string) {
    setValue(next);
    setSaving(true);
    try {
      await fetch(`/api/offers/${offerId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ contractType: next || null }),
      });
      setSavedTick(true);
      setTimeout(() => setSavedTick(false), 1800);
      startTransition(() => router.refresh());
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
      <label
        htmlFor={`contract-${offerId}`}
        className="font-mono uppercase tracking-wider text-stone-500"
      >
        Contrat (override)
      </label>
      <select
        id={`contract-${offerId}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={saving}
        className="rounded-md border border-stone-700 bg-stone-950 px-2 py-1 text-xs text-stone-200 disabled:opacity-60"
      >
        {CONTRACT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {savedTick && (
        <span className="text-[11px] text-emerald-400">sauvegardé</span>
      )}
    </div>
  );
}
