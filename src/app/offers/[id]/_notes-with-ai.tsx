"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  SUGGESTION_KINDS,
  SUGGESTION_KINDS_WITH_OPTIONS,
  SUGGESTION_LABEL,
  LENGTH_LABEL,
  PROVIDER_LABEL,
  type SuggestionKind,
  type SuggestionLength,
} from "@/lib/ai";

interface Props {
  offerId: string;
  initialNotes: string;
}

const KIND_GLYPH: Record<SuggestionKind, string> = {
  reply: "✎",
  client_pitch: "→",
  questions: "?",
  match: "◎",
  tjm: "€",
};

const LENGTH_OPTIONS: SuggestionLength[] = ["short", "standard", "long"];

const FOCUS_SUGGESTIONS: Record<SuggestionKind, string[]> = {
  reply: ["Demander plus d'infos", "Pousser pour un call", "Donner TJM upfront"],
  client_pitch: [
    "Microservices et scalabilité",
    "Secteur santé / banque / fintech",
    "Lead technique et mentorat",
    "Stack Node + React + Cloud",
  ],
  questions: [],
  match: [],
  tjm: [],
};

function kindSupportsOptions(kind: SuggestionKind): boolean {
  return SUGGESTION_KINDS_WITH_OPTIONS.includes(kind);
}

function CharCount({ count, hardLimit }: { count: number; hardLimit: number | null }) {
  const over = hardLimit !== null && count > hardLimit;
  const close = hardLimit !== null && !over && count > hardLimit - 50;
  return (
    <div
      className={`mt-3 flex items-center gap-2 font-mono text-[10px] tabular-nums ${
        over ? "text-rose-400" : close ? "text-amber-400" : "text-stone-500"
      }`}
    >
      <span>
        {count} {hardLimit !== null ? `/ ${hardLimit}` : ""} caractères
      </span>
      {over && hardLimit !== null && (
        <span className="text-rose-300">· dépassement de {count - hardLimit}, à raccourcir</span>
      )}
    </div>
  );
}

export default function NotesWithAi({ offerId, initialNotes }: Props) {
  const [pending, startTransition] = useTransition();
  const [draftNotes, setDraftNotes] = useState(initialNotes);
  const [savedNotes, setSavedNotes] = useState(initialNotes);
  const [savedTick, setSavedTick] = useState(false);

  const [activeKind, setActiveKind] = useState<SuggestionKind | null>(null);
  const [phase, setPhase] = useState<"idle" | "configuring" | "streaming" | "done">("idle");
  const [output, setOutput] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  // Pre-flight options
  const [length, setLength] = useState<SuggestionLength>("standard");
  const [focus, setFocus] = useState("");

  const abortRef = useRef<AbortController | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!savedTick) return;
    const t = setTimeout(() => setSavedTick(false), 2200);
    return () => clearTimeout(t);
  }, [savedTick]);

  useEffect(() => () => abortRef.current?.abort(), []);

  /** Click on a top button — either opens the configurator or starts streaming. */
  function onKindClick(kind: SuggestionKind) {
    if (phase === "streaming") abortRef.current?.abort();
    setActiveKind(kind);
    setOutput("");
    setError(null);
    if (kindSupportsOptions(kind)) {
      setPhase("configuring");
    } else {
      void runSuggestion(kind, {});
    }
  }

  async function runSuggestion(
    kind: SuggestionKind,
    opts: { length?: SuggestionLength; focus?: string }
  ) {
    if (phase === "streaming") abortRef.current?.abort();
    setOutput("");
    setError(null);
    setPhase("streaming");

    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const res = await fetch(`/api/offers/${offerId}/suggest`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, ...opts }),
        signal: ac.signal,
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? `Erreur HTTP ${res.status}`);
        setPhase("done");
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        acc += chunk;
        setOutput(acc);
      }
      setPhase("done");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setError(e instanceof Error ? e.message : String(e));
      setPhase("done");
    }
  }

  function regenerate() {
    if (!activeKind) return;
    if (kindSupportsOptions(activeKind)) {
      void runSuggestion(activeKind, { length, focus });
    } else {
      void runSuggestion(activeKind, {});
    }
  }

  function cancelConfig() {
    setActiveKind(null);
    setPhase("idle");
  }

  function insertIntoNotes() {
    if (!output) return;
    const stamp = activeKind ? `[${SUGGESTION_LABEL[activeKind]}]` : "[Suggestion IA]";
    const block = `${stamp}\n${output.trim()}`;
    const next = draftNotes ? `${draftNotes}\n\n${block}` : block;
    setDraftNotes(next);
    void saveNotes(next);
  }

  async function saveNotes(value?: string) {
    const payload = value ?? draftNotes;
    await fetch(`/api/offers/${offerId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ notes: payload }),
    });
    setSavedNotes(payload);
    setSavedTick(true);
    startTransition(() => router.refresh());
  }

  function appendFocusSuggestion(s: string) {
    setFocus((prev) => (prev ? `${prev}, ${s}` : s));
  }

  const notesDirty = draftNotes !== savedNotes;
  const showPanel =
    activeKind !== null || phase !== "idle" || output.length > 0 || Boolean(error);
  const streaming = phase === "streaming";
  const configuring = phase === "configuring";

  return (
    <section className="mt-8">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">Notes</h2>
        <span className="text-[10px] uppercase tracking-wider text-stone-600">
          Suggestions IA · {PROVIDER_LABEL}
        </span>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {SUGGESTION_KINDS.map((k) => {
          const active = activeKind === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => onKindClick(k)}
              disabled={streaming && active}
              className={`group flex items-center gap-2 rounded-md border px-3 py-2 text-left text-xs transition-colors disabled:cursor-not-allowed ${
                active
                  ? "border-amber-500/50 bg-amber-500/10 text-amber-200"
                  : "border-stone-700/70 bg-stone-900/40 text-stone-300 hover:border-stone-600 hover:bg-stone-900/60"
              }`}
            >
              <span
                className={`font-mono text-sm ${active ? "text-amber-400" : "text-stone-500 group-hover:text-stone-400"}`}
                aria-hidden
              >
                {KIND_GLYPH[k]}
              </span>
              <span className="flex-1 leading-tight">{SUGGESTION_LABEL[k]}</span>
            </button>
          );
        })}
      </div>

      {showPanel && (
        <div className="mt-3 rounded-lg border border-stone-800 bg-stone-900/40 p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <span className="text-[11px] uppercase tracking-wider text-stone-500">
              {activeKind ? SUGGESTION_LABEL[activeKind] : "Suggestion"}
              {streaming && (
                <span className="ml-2 inline-flex items-center gap-1 text-amber-400">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
                  génération…
                </span>
              )}
            </span>
            <div className="flex items-center gap-3">
              {streaming && (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="text-[11px] text-stone-500 hover:text-stone-300 transition-colors"
                >
                  Annuler
                </button>
              )}
              {configuring && (
                <button
                  type="button"
                  onClick={cancelConfig}
                  className="text-[11px] text-stone-500 hover:text-stone-300 transition-colors"
                >
                  Fermer
                </button>
              )}
              {phase === "done" && output && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (activeKind && kindSupportsOptions(activeKind)) {
                        setPhase("configuring");
                      } else {
                        regenerate();
                      }
                    }}
                    className="text-[11px] text-stone-500 hover:text-stone-300 transition-colors"
                  >
                    Régénérer
                  </button>
                  <button
                    type="button"
                    onClick={insertIntoNotes}
                    className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20 transition-colors"
                  >
                    Insérer dans les notes
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Configurator (pre-flight options) */}
          {configuring && activeKind && (
            <div className="space-y-3">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  Longueur
                </span>
                <div className="mt-1 flex gap-1.5">
                  {LENGTH_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setLength(opt)}
                      className={`rounded-md border px-3 py-1 text-xs font-medium transition-colors ${
                        length === opt
                          ? "border-amber-500/50 bg-amber-500/10 text-amber-200"
                          : "border-stone-700/70 text-stone-400 hover:border-stone-600 hover:text-stone-200"
                      }`}
                    >
                      {LENGTH_LABEL[opt]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="focus-input"
                  className="text-[10px] font-semibold uppercase tracking-wider text-stone-500"
                >
                  Points à mettre en avant (optionnel)
                </label>
                <textarea
                  id="focus-input"
                  value={focus}
                  onChange={(e) => setFocus(e.target.value)}
                  rows={2}
                  maxLength={400}
                  placeholder="Ex: insiste sur l'expérience microservices, le secteur santé, ou ton side project DropFlow."
                  className="mt-1 w-full rounded-md border border-stone-700 bg-stone-950 p-2 text-sm leading-relaxed text-stone-100 placeholder:text-stone-600"
                />
                {FOCUS_SUGGESTIONS[activeKind].length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {FOCUS_SUGGESTIONS[activeKind].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => appendFocusSuggestion(s)}
                        className="rounded-full border border-stone-700/70 px-2 py-0.5 text-[10px] text-stone-400 hover:border-stone-600 hover:text-stone-200 transition-colors"
                      >
                        + {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => runSuggestion(activeKind, { length, focus })}
                className="rounded-md bg-amber-500 px-4 py-1.5 text-xs font-medium text-stone-950 hover:bg-amber-400 transition-colors"
              >
                Générer
              </button>
            </div>
          )}

          {/* Output area */}
          {!configuring && (
            <>
              {error ? (
                <p className="font-mono text-xs text-rose-300">{error}</p>
              ) : output ? (
                <>
                  <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-stone-200">
                    {output}
                    {streaming && (
                      <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-amber-400/70 align-middle" />
                    )}
                  </pre>
                  {(activeKind === "client_pitch" || activeKind === "reply") && (
                    <CharCount
                      count={output.length}
                      hardLimit={activeKind === "client_pitch" ? 500 : null}
                    />
                  )}
                </>
              ) : (
                !streaming && (
                  <p className="text-xs text-stone-500">
                    Clique un bouton ci-dessus pour générer une suggestion contextualisée.
                  </p>
                )
              )}
            </>
          )}
        </div>
      )}

      <textarea
        value={draftNotes}
        onChange={(e) => setDraftNotes(e.target.value)}
        rows={6}
        placeholder="TJM négocié, contact, blocages, prochaine étape… ou utilise une suggestion IA ci-dessus."
        className="mt-4 w-full rounded-md border border-stone-700 bg-stone-950 p-3 text-sm leading-relaxed text-stone-100 placeholder:text-stone-600"
      />
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={() => saveNotes()}
          disabled={pending || !notesDirty}
          className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-40 transition-colors"
        >
          {notesDirty ? "Enregistrer" : "À jour"}
        </button>
        <span
          className={`text-[11px] text-emerald-400 transition-opacity duration-300 ${
            savedTick ? "opacity-100" : "opacity-0"
          }`}
          aria-live="polite"
        >
          Sauvegardé
        </span>
      </div>
    </section>
  );
}
