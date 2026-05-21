"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { STATUS_LABEL, STATUS_STYLE } from "@/lib/format";

const STATUSES = ["new", "interested", "applied", "replied", "declined", "archived"];

export default function StatusControls({
  offerId,
  status,
}: {
  offerId: string;
  status: string;
}) {
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useState(status);
  const router = useRouter();

  async function updateStatus(next: string) {
    if (next === current) return;
    setCurrent(next);
    await fetch(`/api/offers/${offerId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    startTransition(() => router.refresh());
  }

  return (
    <section className="mt-10">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">Statut</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {STATUSES.map((s) => {
          const active = current === s;
          return (
            <button
              key={s}
              type="button"
              disabled={pending}
              onClick={() => updateStatus(s)}
              aria-pressed={active}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? STATUS_STYLE[s]
                  : "border-stone-700/70 text-stone-500 hover:border-stone-600 hover:text-stone-300"
              }`}
            >
              {STATUS_LABEL[s]}
            </button>
          );
        })}
      </div>
    </section>
  );
}
