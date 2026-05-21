import { GoogleGenAI, Type } from "@google/genai";
import { profile, experience, skills, projects } from "@/data/cv";

/**
 * AI tailor for the CV. Reads the real CV data + an offer, returns a
 * structured tailoring decision: a tailored summary, the order of
 * experiences (which to keep/skip), per-experience tailored description,
 * and a skill emphasis list. Facts (company, role, period, location)
 * stay immutable — the AI only rewrites prose and reorders.
 */

export interface TailoredCv {
  // 3-5 line professional summary, tailored to the offer
  summary: string;
  // Headline label shown under the name (eg. "Lead Full Stack JavaScript / Cloud")
  headline: string;
  // Experiences in order of relevance. Company + period stay immutable.
  experiences: Array<{
    company: string;
    role: string;
    period: string;
    location: string;
    // Tailored bullet points (max 4), highlighting what's relevant for THIS offer
    bullets: string[];
  }>;
  // Skills grouped, ordered, filtered to what's relevant. Skill names must
  // come from the source data — no invented skills.
  skillsByCategory: Array<{
    category: string;
    skills: string[];
  }>;
  // Project names (from data) most worth showcasing; max 4. Can be empty.
  highlightedProjects: string[];
}

const MODEL = "gemini-2.5-flash";

interface OfferContext {
  title: string;
  company: string | null;
  rawSubject: string;
  rawBodySnippet: string | null;
  contractType: string | null;
  location: string | null;
  remote: string | null;
}

function buildSourcePayload(): string {
  const profileLines = [
    `Nom: ${profile.name}`,
    `Titre actuel: ${profile.title}`,
    `Localisation: ${profile.location}`,
  ];

  const expLines = experience
    .map((e, i) => `[exp_${i}] ${e.role} chez ${e.company} (${e.period}, ${e.location})`)
    .join("\n");

  const projLines = projects
    .map((p) => `[proj] ${p.title} (${p.period}): ${p.description}`)
    .join("\n");

  const skillLines = skills
    .map((s) => `[${s.name}] ${s.skills.join(", ")}`)
    .join("\n");

  return [
    "PROFIL FACTUEL (intangible):",
    profileLines.join("\n"),
    "",
    "EXPÉRIENCES FACTUELLES (intangibles - entreprise, rôle, période, lieu NE PEUVENT PAS être modifiés):",
    expLines,
    "",
    "MISSIONS / PROJETS CLIENTS (source pour rédiger les bullets):",
    projLines,
    "",
    "SKILLS DISPONIBLES (tu ne peux PAS inventer de skill hors de cette liste):",
    skillLines,
  ].join("\n");
}

function buildUserPrompt(offer: OfferContext, source: string): string {
  const offerDesc = [
    `Titre offre: ${offer.title}`,
    offer.company ? `Entreprise: ${offer.company}` : null,
    offer.contractType ? `Contrat: ${offer.contractType}` : null,
    offer.location ? `Lieu: ${offer.location}` : null,
    offer.remote ? `Remote: ${offer.remote}` : null,
    `Sujet email original: ${offer.rawSubject}`,
    offer.rawBodySnippet ? `\nExtrait offre:\n${offer.rawBodySnippet}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  return `Tu adaptes le CV de Khaled à cette offre freelance précise.

OFFRE:
${offerDesc}

${source}

CONSIGNES:
- summary: 3 à 5 lignes en français, ton pro pour CV, parle à la 3e personne ou utilise "je" - reste cohérent.
- headline: un titre court (max 70 caractères) adapté à l'offre, dérivé de "${profile.title}" mais peut être affiné (ex: "Lead Full Stack JavaScript · Microservices & Cloud").
- experiences: les 4 expériences listées en ordre de pertinence pour cette offre, la plus pertinente en premier. Pour chaque, fournis 2 à 4 bullets factuels en français, dérivés des descriptions de mission fournies, mettant en avant ce qui matche l'offre. NE jamais inventer de chiffres ou détails absents des descriptions sources.
- skillsByCategory: réordonne les catégories, et dans chaque catégorie ne garde que les skills pertinents pour l'offre (max 8 par catégorie). Toutes les valeurs doivent EXISTER dans les listes sources.
- highlightedProjects: max 4 titres de projets choisis depuis la liste source (laisse vide si aucun n'est pertinent).

Pas d'emojis. Pas d'em dashes. Pas de superlatifs creux ("expert reconnu", "passionné", etc.).`;
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Missing GEMINI_API_KEY in .env.");
  return new GoogleGenAI({ apiKey });
}

const responseSchema = {
  type: Type.OBJECT,
  required: ["summary", "headline", "experiences", "skillsByCategory", "highlightedProjects"],
  properties: {
    summary: { type: Type.STRING },
    headline: { type: Type.STRING },
    experiences: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ["company", "role", "period", "location", "bullets"],
        properties: {
          company: { type: Type.STRING },
          role: { type: Type.STRING },
          period: { type: Type.STRING },
          location: { type: Type.STRING },
          bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
    skillsByCategory: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ["category", "skills"],
        properties: {
          category: { type: Type.STRING },
          skills: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
    highlightedProjects: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
};

export async function tailorCv(offer: OfferContext): Promise<TailoredCv> {
  const client = getClient();
  const source = buildSourcePayload();
  const prompt = buildUserPrompt(offer, source);

  const result = await client.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema,
      temperature: 0.4,
      maxOutputTokens: 4096,
      thinkingConfig: { thinkingBudget: 0 },
    },
  });

  const text = result.text;
  if (!text) throw new Error("Empty response from Gemini.");

  let parsed: TailoredCv;
  try {
    parsed = JSON.parse(text) as TailoredCv;
  } catch (err) {
    throw new Error(`Invalid JSON from Gemini: ${err instanceof Error ? err.message : String(err)}`);
  }

  return enforceFacts(parsed);
}

/**
 * Defense-in-depth: even though the AI is instructed not to alter facts,
 * we overwrite company / role / period / location with the source data
 * by matching company name. If the AI returns an unknown company, we drop
 * that experience block.
 */
function enforceFacts(t: TailoredCv): TailoredCv {
  const sourceByCompany = new Map(experience.map((e) => [e.company.toLowerCase(), e]));
  const cleanedExperiences = t.experiences
    .map((e) => {
      const src = sourceByCompany.get(e.company.toLowerCase());
      if (!src) return null;
      return {
        company: src.company,
        role: src.role,
        period: src.period,
        location: src.location,
        bullets: (e.bullets ?? []).slice(0, 4),
      };
    })
    .filter((e): e is NonNullable<typeof e> => e !== null);

  // Append any source experience the AI skipped, so nothing is lost
  const includedCompanies = new Set(cleanedExperiences.map((e) => e.company));
  for (const src of experience) {
    if (!includedCompanies.has(src.company)) {
      cleanedExperiences.push({
        company: src.company,
        role: src.role,
        period: src.period,
        location: src.location,
        bullets: [],
      });
    }
  }

  // Clamp skill names to the source set
  const allSkills = new Set<string>();
  for (const cat of skills) for (const s of cat.skills) allSkills.add(s);
  const cleanedSkills = t.skillsByCategory
    .map((cat) => ({
      category: cat.category,
      skills: cat.skills.filter((s) => allSkills.has(s)).slice(0, 8),
    }))
    .filter((c) => c.skills.length > 0);

  // Clamp highlighted projects to source set
  const sourceProjectTitles = new Set(projects.map((p) => p.title));
  const cleanedProjects = (t.highlightedProjects ?? [])
    .filter((p) => sourceProjectTitles.has(p))
    .slice(0, 4);

  return {
    summary: t.summary?.trim() ?? "",
    headline: (t.headline ?? profile.title).trim().slice(0, 100),
    experiences: cleanedExperiences,
    skillsByCategory: cleanedSkills,
    highlightedProjects: cleanedProjects,
  };
}
