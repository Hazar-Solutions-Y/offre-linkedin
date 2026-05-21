import Link from "next/link";
import { prisma } from "@/lib/db";
import {
  STATUS_LABEL,
  STATUS_STYLE,
  SOURCE_LABEL,
  CONTRACT_LABEL,
  relativeDate,
  formatTjm,
} from "@/lib/format";

export const dynamic = "force-dynamic";

interface SearchParams {
  status?: string;
  source?: string;
  contract?: string;
  q?: string;
}

const ALL_STATUSES = ["new", "interested", "applied", "replied", "declined", "archived"];
const ALL_SOURCES = ["linkedin_alert", "linkedin_jobs", "linkedin_message", "freework", "recruiter", "manual"];
const ALL_CONTRACTS = ["freelance", "cdi", "cdd", "portage"];

export default async function OffersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;

  const where = {
    ...(params.status && ALL_STATUSES.includes(params.status) ? { status: params.status } : {}),
    ...(params.source && ALL_SOURCES.includes(params.source) ? { source: params.source } : {}),
    ...(params.contract && ALL_CONTRACTS.includes(params.contract)
      ? { contractType: params.contract }
      : {}),
    ...(params.q
      ? {
          OR: [
            { title: { contains: params.q } },
            { company: { contains: params.q } },
            { rawSubject: { contains: params.q } },
          ],
        }
      : {}),
  };

  const offers = await prisma.offer.findMany({
    where,
    orderBy: { receivedAt: "desc" },
    take: 200,
  });

  const hasFilters = Boolean(params.q || params.status || params.source || params.contract);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-6 flex items-baseline justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Offres</h1>
          <p className="mt-1 font-mono text-xs tabular-nums text-stone-500">
            {offers.length} résultat{offers.length > 1 ? "s" : ""}
            {hasFilters ? " (filtrés)" : ""}
          </p>
        </div>
      </header>

      <form className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-stone-800 bg-stone-900/40 p-3">
        <input
          type="search"
          name="q"
          defaultValue={params.q ?? ""}
          placeholder="Titre, entreprise, sujet…"
          className="min-w-60 flex-1 rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm text-stone-100 placeholder:text-stone-600"
        />
        <Select name="status" current={params.status} label="Statut" options={ALL_STATUSES} labelMap={STATUS_LABEL} />
        <Select name="source" current={params.source} label="Source" options={ALL_SOURCES} labelMap={SOURCE_LABEL} />
        <Select name="contract" current={params.contract} label="Contrat" options={ALL_CONTRACTS} labelMap={CONTRACT_LABEL} />
        <button
          type="submit"
          className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20 transition-colors"
        >
          Filtrer
        </button>
        {hasFilters && (
          <Link
            href="/offers"
            className="text-xs text-stone-500 hover:text-stone-300 transition-colors"
          >
            Reset
          </Link>
        )}
      </form>

      <ul className="divide-y divide-stone-800 overflow-hidden rounded-lg border border-stone-800">
        {offers.length === 0 && <EmptyOffers hasFilters={hasFilters} />}
        {offers.map((o) => (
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
    </div>
  );
}

function EmptyOffers({ hasFilters }: { hasFilters: boolean }) {
  return (
    <li className="px-6 py-12 text-center">
      <p className="text-sm text-stone-400">
        {hasFilters
          ? "Aucune offre ne correspond à ces filtres."
          : "Aucune offre encore en base."}
      </p>
      <p className="mt-1 text-xs text-stone-500">
        {hasFilters ? (
          "Essaie d’élargir un critère ou de reset."
        ) : (
          <>
            Lance une sync depuis le{" "}
            <Link href="/" className="text-amber-300 hover:text-amber-200 transition-colors">
              dashboard
            </Link>
            .
          </>
        )}
      </p>
    </li>
  );
}

function Select({
  name,
  current,
  label,
  options,
  labelMap,
}: {
  name: string;
  current?: string;
  label: string;
  options: string[];
  labelMap: Record<string, string>;
}) {
  return (
    <select
      name={name}
      defaultValue={current ?? ""}
      className="rounded-md border border-stone-700 bg-stone-950 px-2 py-1.5 text-xs text-stone-300"
    >
      <option value="">{label}</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {labelMap[o] ?? o}
        </option>
      ))}
    </select>
  );
}
