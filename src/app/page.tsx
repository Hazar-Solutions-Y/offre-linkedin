import Link from "next/link";
import { prisma } from "@/lib/db";
import { isConnected, getConnectedEmail } from "@/lib/gmail";
import {
  STATUS_LABEL,
  STATUS_STYLE,
  SOURCE_LABEL,
  CONTRACT_LABEL,
  relativeDate,
  formatTjm,
} from "@/lib/format";
import SyncButton from "./_components/sync-button";

export const dynamic = "force-dynamic";

const STATUS_ORDER = ["new", "interested", "applied", "replied", "declined", "archived"] as const;

export default async function Dashboard() {
  const connected = await isConnected();
  const email = connected ? await getConnectedEmail() : null;

  const [grouped, recent, lastSync] = await Promise.all([
    prisma.offer.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.offer.findMany({
      orderBy: { receivedAt: "desc" },
      take: 10,
    }),
    prisma.syncLog.findFirst({ orderBy: { startedAt: "desc" } }),
  ]);

  const countByStatus: Record<string, number> = {};
  for (const g of grouped) countByStatus[g.status] = g._count._all;
  const total = grouped.reduce((s, g) => s + g._count._all, 0);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-3 text-sm">
          {connected ? (
            <>
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden />
                Gmail connecté
              </span>
              {email && <span className="font-mono text-xs text-stone-500">{email}</span>}
            </>
          ) : (
            <Link
              href="/setup"
              className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 transition-colors"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden />
              Gmail non connecté, configurer →
            </Link>
          )}
        </div>
        <div className="flex items-center gap-4 text-xs text-stone-500">
          {lastSync?.finishedAt ? (
            <span>
              Dernière sync il y a{" "}
              {relativeDate(lastSync.finishedAt).replace(/^il y a /, "")}
            </span>
          ) : (
            <span>Aucune sync</span>
          )}
          <SyncButton disabled={!connected} />
        </div>
      </header>

      <section className="mb-12">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
          <Kpi label="Total" value={total} accent="stone" />
          {STATUS_ORDER.map((s) => (
            <Kpi key={s} label={STATUS_LABEL[s]} value={countByStatus[s] ?? 0} accent={s} />
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400">
            Derniers ajouts
          </h2>
          <Link
            href="/offers"
            className="text-xs text-stone-500 hover:text-stone-300 transition-colors"
          >
            Toutes les offres →
          </Link>
        </div>

        {recent.length === 0 ? (
          <EmptyDashboard connected={connected} />
        ) : (
          <ul className="divide-y divide-stone-800 overflow-hidden rounded-lg border border-stone-800">
            {recent.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/offers/${o.id}`}
                  className="flex items-center gap-4 px-4 py-3 hover:bg-stone-900/60 transition-colors"
                >
                  <span
                    className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[o.status] ?? STATUS_STYLE.new}`}
                  >
                    {STATUS_LABEL[o.status] ?? o.status}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-stone-100">{o.title}</p>
                    <p className="truncate text-xs text-stone-500">
                      {[
                        o.company,
                        SOURCE_LABEL[o.source] ?? o.source,
                        o.contractType ? CONTRACT_LABEL[o.contractType] ?? o.contractType : null,
                        o.location,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  {formatTjm(o.tjmMin, o.tjmMax) ? (
                    <span className="shrink-0 font-mono text-xs tabular-nums text-emerald-300">
                      {formatTjm(o.tjmMin, o.tjmMax)}
                    </span>
                  ) : null}
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-stone-600">
                    {relativeDate(o.receivedAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function EmptyDashboard({ connected }: { connected: boolean }) {
  return (
    <div className="rounded-lg border border-dashed border-stone-800 px-6 py-12 text-center">
      <p className="text-sm text-stone-400">
        {connected
          ? "Aucune offre encore en base."
          : "Gmail n’est pas encore connecté."}
      </p>
      <p className="mt-1 text-xs text-stone-500">
        {connected ? (
          "Lance une sync depuis le bouton en haut à droite. Elle scanne les 30 derniers jours."
        ) : (
          <>
            La sync nécessite un accès{" "}
            <code className="rounded bg-stone-900 px-1 font-mono">gmail.readonly</code>. À
            configurer une seule fois.
          </>
        )}
      </p>
      {!connected && (
        <Link
          href="/setup"
          className="mt-4 inline-block rounded-md bg-amber-500 px-3 py-1.5 text-xs font-medium text-stone-950 hover:bg-amber-400 transition-colors"
        >
          Configurer Gmail
        </Link>
      )}
    </div>
  );
}

function Kpi({ label, value, accent }: { label: string; value: number; accent: string }) {
  const accentClass: Record<string, string> = {
    stone: "border-stone-700 bg-stone-900/50",
    new: "border-amber-500/30 bg-amber-500/5",
    interested: "border-emerald-500/30 bg-emerald-500/5",
    applied: "border-sky-500/30 bg-sky-500/5",
    replied: "border-violet-500/30 bg-violet-500/5",
    declined: "border-rose-500/30 bg-rose-500/5",
    archived: "border-stone-600/40 bg-stone-800/30",
  };
  return (
    <div className={`rounded-lg border px-4 py-3 ${accentClass[accent] ?? accentClass.stone}`}>
      <div className="text-[10px] uppercase tracking-wider text-stone-500">{label}</div>
      <div className="mt-1 font-mono text-2xl tabular-nums text-stone-100">{value}</div>
    </div>
  );
}
