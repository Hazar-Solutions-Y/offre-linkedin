"use client";

import { useState } from "react";

interface Props {
  text: string;
  /** Below this length, render fully without "Voir tout" toggle. */
  fullThreshold?: number;
  /** Number of characters shown when collapsed. */
  collapsedChars?: number;
}

const URL_REGEX = /(https?:\/\/[^\s<>"'`]+[^\s<>"'`.,;:!?)\]])/g;

function shortenUrl(url: string, max = 55): string {
  if (url.length <= max) return url;
  try {
    const u = new URL(url);
    const host = u.host.replace(/^www\./, "");
    const path = u.pathname === "/" ? "" : u.pathname;
    const short = `${host}${path}`;
    if (short.length <= max) return short;
    return `${short.slice(0, max - 1)}…`;
  } catch {
    return `${url.slice(0, max - 1)}…`;
  }
}

function renderLinkifiedParagraph(text: string, paragraphIndex: number) {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;
  for (const m of text.matchAll(URL_REGEX)) {
    const idx = m.index ?? 0;
    if (idx > lastIndex) parts.push(text.slice(lastIndex, idx));
    const url = m[0];
    parts.push(
      <a
        key={`${paragraphIndex}-${key++}`}
        href={url}
        target="_blank"
        rel="noreferrer noopener"
        className="break-all text-amber-400 underline decoration-amber-700/50 underline-offset-2 hover:decoration-amber-400 transition-colors"
      >
        {shortenUrl(url)}
      </a>
    );
    lastIndex = idx + url.length;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts.length === 0 ? text : parts;
}

export default function EmailBody({
  text,
  fullThreshold = 600,
  collapsedChars = 500,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const trimmed = text.trim();
  if (!trimmed) return null;

  const isLong = trimmed.length > fullThreshold;
  const visible = !isLong || expanded ? trimmed : `${trimmed.slice(0, collapsedChars)}…`;

  // Split on blank lines (paragraphs). Falls back gracefully if the body is flat.
  const paragraphs = visible
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="space-y-3">
      {paragraphs.map((p, i) => (
        <p
          key={i}
          className="whitespace-pre-line break-words text-sm leading-relaxed text-stone-300"
        >
          {renderLinkifiedParagraph(p, i)}
        </p>
      ))}
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-2 text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors"
        >
          {expanded ? "Réduire ←" : `Voir tout (${trimmed.length.toLocaleString("fr-FR")} car.) →`}
        </button>
      )}
    </div>
  );
}
