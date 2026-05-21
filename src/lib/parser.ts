/**
 * Email-to-Offer parser.
 *
 * Each sender has its own heuristics. The parser returns a normalized
 * Partial<Offer> ready for upsert. We're conservative: when a field
 * cannot be confidently inferred we leave it null and let the user
 * review the raw subject in the detail page.
 */

export type ParsedOffer = {
  source: string;
  company: string | null;
  title: string;
  description: string | null;
  tjmMin: number | null;
  tjmMax: number | null;
  currency: string;
  location: string | null;
  remote: string | null; // 'remote' | 'hybrid' | 'onsite' | null
  contractType: string | null; // 'freelance' | 'cdi' | 'cdd' | 'portage' | 'unknown'
  tags: string[];
  rawSubject: string;
  rawBodySnippet: string | null;
};

export interface RawEmail {
  messageId: string;
  threadId: string;
  sender: string;
  subject: string;
  snippet: string;
  date: string;
}

/* ------------------------------------------------------------------ */
/* TJM extraction                                                     */
/* ------------------------------------------------------------------ */

// Matches: €500-€680 / day, €500/day, 500-680€/j, 3 300 € net/mois, up to €60K/year
const TJM_PATTERNS = [
  // €X-€Y / day  or  X-Y €/jour
  /(?:€\s?|EUR\s?)?([\d\s]{2,6})\s?(?:€|EUR)?\s?[-–à]\s?(?:€\s?)?([\d\s]{2,6})\s?(?:€|EUR)?\s?\/\s?(?:day|jour|j\b|d\b)/i,
  // €X / day  or  X €/jour
  /(?:€\s?|EUR\s?)?([\d\s]{2,6})\s?(?:€|EUR)?\s?\/\s?(?:day|jour|j\b|d\b)/i,
  // up to €X/day
  /up\s?to\s?(?:€\s?|EUR\s?)?([\d\s]{2,6})\s?(?:€|EUR)?\s?\/\s?(?:day|jour|j\b|d\b)/i,
];

const SALARY_PATTERNS = [
  // €48K-€60K / year   or   48-60k€/an   or   €60K/year
  /(?:€\s?|EUR\s?)?([\d]{2,3})\s?[Kk]?\s?[-–à]\s?(?:€\s?)?([\d]{2,3})\s?[Kk]\s?(?:€|EUR)?\s?\/\s?(?:year|an|annee)/i,
  /up\s?to\s?(?:€\s?|EUR\s?)?([\d]{2,3})\s?[Kk]\s?(?:€|EUR)?\s?\/\s?(?:year|an|annee)/i,
  /([\d\s]{4,6})\s?€\s?(?:net\s?)?\/\s?mois/i,
];

function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/[\s,]/g, "");
  const n = parseInt(cleaned, 10);
  return Number.isFinite(n) ? n : null;
}

function extractTjm(text: string): { tjmMin: number | null; tjmMax: number | null } {
  for (const re of TJM_PATTERNS) {
    const m = text.match(re);
    if (!m) continue;
    if (m.length === 3 && m[1] && m[2]) {
      const min = parseAmount(m[1]);
      const max = parseAmount(m[2]);
      if (min && max) return { tjmMin: min, tjmMax: max };
    } else if (m[1]) {
      const single = parseAmount(m[1]);
      if (single) return { tjmMin: single, tjmMax: single };
    }
  }
  return { tjmMin: null, tjmMax: null };
}

/* ------------------------------------------------------------------ */
/* Contract type / remote / location detection                        */
/* ------------------------------------------------------------------ */

// Companies that almost exclusively post freelance missions
const FREELANCE_PLATFORMS = [
  "free-work",
  "freework",
  "malt",
  "comet.co",
  "kicklox",
  "mission.dev",
  "crème de la crème",
  "agsi-net",
  "urban linker",
  "reservoir jobs",
  "kestio",
];

function detectContract(text: string, company: string | null = null): string | null {
  // Strip LinkedIn invisible padding chars before matching
  const cleaned = text.replace(/[͏​‌‍‎‏͎͍̿]/g, "");
  const lc = cleaned.toLowerCase();

  // ── 1. Explicit bracket/paren markers in the title (highest priority) ──
  // These are very strong because LinkedIn alert titles are well-structured.
  const explicitCdi = /\[\s*CDI\s*\]|\(\s*CDI\s*\)|^\s*CDI\b|-\s*CDI\b|\bCDI\s*\(F\/H\)/i.test(cleaned);
  const explicitFreelance = /\[\s*Freelance\s*\]|\(\s*Freelance\s*\)|\/\s*Freelance\b|-\s*Freelance\b/i.test(cleaned);
  const explicitCdd = /\[\s*CDD\s*\]|\(\s*CDD\s*\)/i.test(cleaned);
  const explicitPortage = /\[\s*Portage\s*\]|\(\s*Portage\s*\)/i.test(cleaned);

  if (explicitCdi && explicitFreelance) return "freelance"; // "CDI & Freelance" → user pref
  if (explicitCdi) return "cdi";
  if (explicitFreelance) return "freelance";
  if (explicitCdd) return "cdd";
  if (explicitPortage) return "portage";

  // ── 2. Strong content signals (numeric or unambiguous keywords) ──
  const hasTjm = /\btjm\b/i.test(cleaned);
  const hasDailyRate = /\d[\d\s.,]*\s?€\s?(?:net\s?)?\/\s?(?:j|jour|day)\b/i.test(cleaned)
    || /\d[\d\s.,]*\s?€\s?-\s?\d[\d\s.,]*\s?€?\s?\/\s?(?:j|jour|day)\b/i.test(cleaned);
  const hasUpToDay = /up to\s+€?[\d,]+\/day/i.test(cleaned);
  const hasIndep = /\bind[ée]pendant\b/i.test(lc);
  const hasMissionContext =
    /\bmission\s+(?:freelance|de\s+\d|consiste|d['ée]marrage|renouvelable)/i.test(cleaned);

  const hasMonthlySalary =
    /\d[\d\s.,]*\s?€\s?(?:net\s?)?\/\s?mois/i.test(cleaned) ||
    /salaire.{0,30}\/\s?mois/i.test(lc);
  const hasSalaryRangeK =
    /€?\d{2,3}\s?[Kk]\s?-\s?€?\d{2,3}\s?[Kk]\s?(?:\/\s?(?:year|an|annee))?/i.test(cleaned);
  const hasUpToYear = /up to\s+€?\d+[Kk]?\/year/i.test(cleaned);
  const hasTempsPlein = /\btemps\s?plein\b/i.test(lc);

  if (hasTjm || hasDailyRate || hasUpToDay) return "freelance";
  if (hasMonthlySalary || hasSalaryRangeK || hasUpToYear) return "cdi";
  if (hasIndep || hasMissionContext) return "freelance";
  if (hasTempsPlein) return "cdi";

  // ── 3. Weaker signals: bare "Freelance" / "CDI" word + company hint ──
  const hasFreelanceWord = /\bfreelance\b/i.test(cleaned);
  const hasCdiWord = /\bcdi\b/i.test(cleaned);
  const hasCddWord = /\bcdd\b/i.test(cleaned);

  if (hasFreelanceWord && hasCdiWord) return "freelance"; // mixed → user pref
  if (hasFreelanceWord) return "freelance";
  if (hasCdiWord) return "cdi";
  if (hasCddWord) return "cdd";

  // ── 4. Last-resort: known freelance platform as company ──
  if (company) {
    const lcCompany = company.toLowerCase();
    if (FREELANCE_PLATFORMS.some((p) => lcCompany.includes(p))) {
      return "freelance";
    }
  }

  return null;
}

function detectRemote(text: string): string | null {
  const lc = text.toLowerCase();
  if (/\bremote\b|t[ée]l[ée]travail|100\s?%\s?remote|full\s?remote/.test(lc)) return "remote";
  if (/\bhybrid(?:e)?\b/.test(lc)) return "hybrid";
  if (/\bonsite\b|\bsur\s?site\b|\bpr[ée]sentiel\b/.test(lc)) return "onsite";
  return null;
}

function detectLocation(text: string): string | null {
  // Very rough: look for common French cities + Remote
  const cities = [
    "Paris", "Lyon", "Marseille", "Bordeaux", "Lille", "Toulouse", "Nantes",
    "Strasbourg", "Grenoble", "Montpellier", "Rennes", "Sophia Antipolis",
    "Guyancourt", "Neuilly", "La Défense", "Saint-Denis", "Boulogne",
  ];
  for (const c of cities) {
    if (text.includes(c)) return c;
  }
  if (/\bremote\b/i.test(text)) return "Remote";
  return null;
}

/* ------------------------------------------------------------------ */
/* Sender-specific parsers                                            */
/* ------------------------------------------------------------------ */

/**
 * LinkedIn job alert subject patterns:
 *   "Développeur Full-Stack (JavaScript) H/F at Kicklox"
 *   "Software Engineer Fullstack - Internal Tools (CDI & Freelance) at Bricks.co: up to €60K/year"
 *   "[LFR] Développement Backstage, Sénior à Guyancourt - 1493 (IT) / Freelance at AGSI-NET - Jobs: up to €680/day"
 *   "Senior Backend Engineer at Remote"   (Remote here is the company)
 */
function parseLinkedInAlert(email: RawEmail): ParsedOffer {
  const subject = email.subject;
  // Split on " at " — last occurrence wins (titles can contain " at ")
  const atIdx = subject.lastIndexOf(" at ");
  let title = subject;
  let companyAndExtra: string | null = null;
  if (atIdx > 0) {
    title = subject.slice(0, atIdx).trim();
    companyAndExtra = subject.slice(atIdx + 4).trim();
  }

  let company: string | null = null;
  if (companyAndExtra) {
    // Strip trailing ": <salary>" or " - Jobs: ..."
    const colonIdx = companyAndExtra.indexOf(":");
    if (colonIdx > 0) {
      company = companyAndExtra.slice(0, colonIdx).trim();
    } else {
      company = companyAndExtra;
    }
    // Strip " - Jobs" suffix
    company = company.replace(/\s*-\s*Jobs\s*$/, "").trim();
  }

  const fullText = `${subject} ${email.snippet}`;
  const { tjmMin, tjmMax } = extractTjm(fullText);

  return {
    source: "linkedin_alert",
    company,
    title,
    description: email.snippet || null,
    tjmMin,
    tjmMax,
    currency: "EUR",
    location: detectLocation(fullText),
    remote: detectRemote(fullText),
    contractType: detectContract(fullText, company),
    tags: [],
    rawSubject: subject,
    rawBodySnippet: email.snippet || null,
  };
}

/**
 * LinkedIn jobs-listings format:
 *   "Arbalett is hiring a Full Stack Developer - SaaS AI, Next.js, Nest.js | Temps plein | 3 300 € net/mois"
 */
function parseLinkedInJobsListing(email: RawEmail): ParsedOffer {
  const subject = email.subject;
  let company: string | null = null;
  let title = subject;
  const m = subject.match(/^(.+?)\s+is hiring (?:a |an )?(.+)$/i);
  if (m) {
    company = m[1].trim();
    title = m[2].trim();
    // Strip trailing salary / contract info
    const pipeIdx = title.indexOf(" | ");
    if (pipeIdx > 0) title = title.slice(0, pipeIdx).trim();
  }
  const fullText = `${subject} ${email.snippet}`;
  const { tjmMin, tjmMax } = extractTjm(fullText);

  return {
    source: "linkedin_jobs",
    company,
    title,
    description: email.snippet || null,
    tjmMin,
    tjmMax,
    currency: "EUR",
    location: detectLocation(fullText),
    remote: detectRemote(fullText),
    contractType: detectContract(fullText, company),
    tags: [],
    rawSubject: subject,
    rawBodySnippet: email.snippet || null,
  };
}

function parseFreeWork(email: RawEmail): ParsedOffer {
  // Free-Work newsletters bundle multiple offers; use the subject as title for now.
  const fullText = `${email.subject} ${email.snippet}`;
  const { tjmMin, tjmMax } = extractTjm(fullText);
  return {
    source: "freework",
    company: null,
    title: email.subject,
    description: email.snippet || null,
    tjmMin,
    tjmMax,
    currency: "EUR",
    location: detectLocation(fullText),
    remote: detectRemote(fullText),
    contractType: detectContract(fullText) ?? "freelance",
    tags: ["newsletter"],
    rawSubject: email.subject,
    rawBodySnippet: email.snippet || null,
  };
}

function parseRecruiterDirect(email: RawEmail): ParsedOffer {
  const fullText = `${email.subject} ${email.snippet}`;
  const { tjmMin, tjmMax } = extractTjm(fullText);
  return {
    source: "recruiter",
    company: null, // unknown until user assigns
    title: email.subject,
    description: email.snippet || null,
    tjmMin,
    tjmMax,
    currency: "EUR",
    location: detectLocation(fullText),
    remote: detectRemote(fullText),
    contractType: detectContract(fullText, null),
    tags: [`from:${email.sender}`],
    rawSubject: email.subject,
    rawBodySnippet: email.snippet || null,
  };
}

function parseLinkedInMessage(email: RawEmail): ParsedOffer {
  // Notification of LinkedIn DM activity — usually low signal.
  return {
    source: "linkedin_message",
    company: null,
    title: email.subject,
    description: email.snippet || null,
    tjmMin: null,
    tjmMax: null,
    currency: "EUR",
    location: null,
    remote: null,
    contractType: null,
    tags: ["linkedin-notification"],
    rawSubject: email.subject,
    rawBodySnippet: email.snippet || null,
  };
}

/* ------------------------------------------------------------------ */
/* Dispatcher                                                         */
/* ------------------------------------------------------------------ */

export function parseEmail(email: RawEmail): ParsedOffer {
  const sender = email.sender.toLowerCase();
  if (sender.includes("jobalerts-noreply@linkedin.com")) return parseLinkedInAlert(email);
  if (sender.includes("jobs-listings@linkedin.com")) return parseLinkedInJobsListing(email);
  if (sender.includes("messages-noreply@linkedin.com")) return parseLinkedInMessage(email);
  if (sender.includes("free-work.com") || sender.includes("freework")) return parseFreeWork(email);
  // Treat anything else as a direct recruiter email.
  return parseRecruiterDirect(email);
}

/** Whether an email should be ingested at all (filters out pure noise). */
export function shouldIngest(email: RawEmail): boolean {
  const sender = email.sender.toLowerCase();
  // Skip LinkedIn newsletters/posts (not actual job activity)
  if (sender.includes("newsletters-noreply@linkedin.com")) return false;
  if (sender.includes("updates-noreply@linkedin.com")) return false;
  if (sender.includes("invitations@linkedin.com")) return false; // connection invites, not jobs
  // Skip Malt/Comet/Jump platform newsletters (not specific offers)
  const subject = email.subject.toLowerCase();
  if (
    sender.includes("malt.com") ||
    sender.includes("comet.co") ||
    sender.includes("join-jump.com")
  ) {
    if (!/(mission|offre|tjm|freelance|opportunit)/i.test(subject)) return false;
  }
  return true;
}
