import { GoogleGenAI } from "@google/genai";
import { profileSummary, PROFILE } from "./profile";

export type SuggestionKind = "reply" | "client_pitch" | "questions" | "match" | "tjm";

export const SUGGESTION_KINDS: SuggestionKind[] = ["reply", "client_pitch", "questions", "match", "tjm"];

export const SUGGESTION_LABEL: Record<SuggestionKind, string> = {
  reply: "Brouillon de réponse",
  client_pitch: "Message candidature client",
  questions: "Questions à poser",
  match: "Évaluation match",
  tjm: "TJM suggéré",
};

/** Kinds that support length + focus pre-flight controls. */
export const SUGGESTION_KINDS_WITH_OPTIONS: SuggestionKind[] = ["reply", "client_pitch"];

export type SuggestionLength = "short" | "standard" | "long";

export const LENGTH_LABEL: Record<SuggestionLength, string> = {
  short: "Court",
  standard: "Standard",
  long: "Long",
};

export interface SuggestionOptions {
  length?: SuggestionLength;
  focus?: string;
}

function lengthInstruction(kind: SuggestionKind, length: SuggestionLength): string {
  if (kind === "reply") {
    if (length === "short") return "Très court: 3 à 4 lignes.";
    if (length === "long") return "Étendu: 8 à 10 lignes, peut inclure un paragraphe sur l'approche.";
    return "Standard: 4 à 6 lignes.";
  }
  if (kind === "client_pitch") {
    if (length === "short") return "Court: 150 à 250 caractères (espaces inclus).";
    if (length === "long") return "Détaillé: 450 à 500 caractères (espaces inclus).";
    return "Standard: 350 à 450 caractères (espaces inclus).";
  }
  return "";
}

function focusInstruction(focus: string | undefined): string {
  const trimmed = focus?.trim();
  if (!trimmed) return "";
  return `\n\nINSISTE EN PRIORITÉ SUR: ${trimmed}`;
}

export const PROVIDER_LABEL = "Gemini 2.5 Flash";

const MODEL = "gemini-2.5-flash";

const SYSTEM_INSTRUCTION = `Tu es l'assistant freelance de Khaled. Tu réponds toujours en français.

Voici son profil:
${profileSummary()}

Règles:
- Réponses courtes, directes, sans intro ni outro.
- Pas d'emojis. Pas d'em dashes (—). Pas de "j'espère que ce mail vous trouve bien".
- Adapte le ton à un message professionnel français standard (vouvoiement par défaut, tutoiement seulement si l'expéditeur tutoie en premier).
- Si la mission est manifestement hors scope (junior, hors stack, salaire ridicule), dis-le franchement sans détour.
- Quand tu cites un TJM, exprime-le en €/jour avec une justification d'une ligne maximum.`;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Missing GEMINI_API_KEY in .env. Crée une clé sur https://aistudio.google.com/apikeys puis ajoute-la dans .env."
    );
  }
  return new GoogleGenAI({ apiKey });
}

interface OfferContext {
  title: string;
  company: string | null;
  rawSubject: string;
  rawBodySnippet: string | null;
  source: string;
  contractType: string | null;
  location: string | null;
  remote: string | null;
  tjmMin: number | null;
  tjmMax: number | null;
}

function offerDescription(offer: OfferContext): string {
  const lines: string[] = [];
  lines.push(`Sujet email original: ${offer.rawSubject}`);
  if (offer.company) lines.push(`Entreprise détectée: ${offer.company}`);
  if (offer.contractType) lines.push(`Type de contrat détecté: ${offer.contractType}`);
  if (offer.location) lines.push(`Lieu: ${offer.location}`);
  if (offer.remote) lines.push(`Remote: ${offer.remote}`);
  if (offer.tjmMin || offer.tjmMax) {
    if (offer.tjmMin === offer.tjmMax) lines.push(`TJM affiché: ${offer.tjmMin} €/j`);
    else lines.push(`TJM affiché: ${offer.tjmMin ?? "?"} – ${offer.tjmMax ?? "?"} €/j`);
  }
  lines.push(`Source: ${offer.source}`);
  if (offer.rawBodySnippet) {
    lines.push("");
    lines.push("Extrait email:");
    lines.push(offer.rawBodySnippet);
  }
  return lines.join("\n");
}

function userPromptFor(
  kind: SuggestionKind,
  offer: OfferContext,
  options: SuggestionOptions = {}
): string {
  const description = offerDescription(offer);
  const length = options.length ?? "standard";
  const lengthLine = lengthInstruction(kind, length);
  const focusLine = focusInstruction(options.focus);

  switch (kind) {
    case "reply":
      return `Voici une opportunité freelance reçue par mail.

${description}

Rédige UNIQUEMENT un brouillon de réponse, signature "Khaled" en fin. Pas d'objet. Ton professionnel. Si pertinent, mentionne une dispo courante ("disponible à partir de la semaine prochaine"), un TJM dans la fourchette ${PROFILE.targetTjmRange.min}-${PROFILE.targetTjmRange.max} €/j, et propose un échange visio rapide. Ne signe pas avec un placeholder type "[Votre nom]".

Longueur: ${lengthLine}${focusLine}`;

    case "client_pitch":
      return `Voici une opportunité freelance:

${description}

Rédige un message de candidature à destination DIRECTE du client (pas d'intermédiaire recruteur), pour une plateforme type Free-Work / Malt / Comet.

CONTRAINTE DURE: le message NE DOIT JAMAIS dépasser 500 caractères (espaces et ponctuation inclus). La plateforme rejette tout dépassement. Compte tes caractères avant de répondre.

Format STRICT:
- En français.
- Accroche directe (pas de "Bonjour"): cite UNE expérience pertinente parmi GE HealthCare, Datatys, Société Générale, SLIB, CISIRH, ou DropFlow.
- 1 point qui lie l'offre à une réalisation concrète du profil.
- Dispo + TJM dans la fourchette ${PROFILE.targetTjmRange.min}-${PROFILE.targetTjmRange.max} €/j (calé sur ce que tu vois de l'offre).
- Closing rapide proposant un call. Signature "Khaled Ebdelli".

Pas d'objet. Pas de superlatif creux (passionné, expert reconnu, ravi, etc.). Coupe court plutôt que de dépasser 500 caractères.

Longueur cible: ${lengthLine}${focusLine}`;

    case "questions":
      return `Voici une opportunité freelance:

${description}

Liste 4 à 5 questions courtes que Khaled devrait poser au recruteur pour qualifier la mission. Format: tirets, une question par ligne, pas plus de 12 mots par question. Couvre durée, télétravail, équipe, stack précise, TJM (si pas mentionné), modalités de facturation.`;

    case "match":
      return `Voici une opportunité freelance:

${description}

Donne ton évaluation en ce format STRICT (pas plus de 5 lignes au total):

Verdict: Match fort | Match partiel | Skip
Pourquoi: <1 phrase concrète>
Bémol: <1 phrase, ou "aucun" si pas de bémol>
Action recommandée: <1 phrase d'action>`;

    case "tjm":
      return `Voici une opportunité freelance:

${description}

Donne une fourchette TJM marché 2026 France pour un Lead Dev Full Stack JS senior (10+ ans) sur cette mission précise. Format STRICT:

Fourchette: X €/j – Y €/j
Justification: <1 phrase>
Position de Khaled: <où placer son TJM dans la fourchette, 1 phrase>

Si la mission est un CDI ou un format incompatible avec un TJM, écris UNIQUEMENT: "Pas applicable: <raison en 1 phrase>".`;
  }
}

export async function* streamSuggestion(
  kind: SuggestionKind,
  offer: OfferContext,
  options: SuggestionOptions = {}
): AsyncGenerator<string, void, void> {
  const client = getClient();
  const stream = await client.models.generateContentStream({
    model: MODEL,
    contents: userPromptFor(kind, offer, options),
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: 0.5,
      maxOutputTokens: 1024,
      thinkingConfig: { thinkingBudget: 0 },
    },
  });

  for await (const chunk of stream) {
    const text = chunk.text;
    if (text) yield text;
  }
}
