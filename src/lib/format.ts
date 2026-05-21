import { formatDistanceToNow, format } from "date-fns";
import { fr } from "date-fns/locale";

export function relativeDate(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return formatDistanceToNow(date, { addSuffix: true, locale: fr });
}

export function absoluteDate(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return format(date, "d MMM yyyy 'à' HH:mm", { locale: fr });
}

export function formatTjm(min: number | null, max: number | null, currency = "EUR"): string | null {
  if (!min && !max) return null;
  const sym = currency === "EUR" ? "€" : currency;
  if (min && max && min !== max) return `${min}–${max} ${sym}/j`;
  return `${min ?? max} ${sym}/j`;
}

export const STATUS_LABEL: Record<string, string> = {
  new: "Nouveau",
  interested: "Intéressé",
  applied: "Postulé",
  replied: "Répondu",
  declined: "Décliné",
  archived: "Archivé",
};

export const STATUS_STYLE: Record<string, string> = {
  new: "bg-amber-500/10 text-amber-300 border-amber-500/30",
  interested: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  applied: "bg-sky-500/10 text-sky-300 border-sky-500/30",
  replied: "bg-violet-500/10 text-violet-300 border-violet-500/30",
  declined: "bg-rose-500/10 text-rose-300 border-rose-500/30",
  archived: "bg-stone-500/10 text-stone-300 border-stone-500/30",
};

export const SOURCE_LABEL: Record<string, string> = {
  linkedin_alert: "LinkedIn (alerte)",
  linkedin_jobs: "LinkedIn (offre)",
  linkedin_message: "LinkedIn (DM)",
  freework: "Free-Work",
  recruiter: "Recruteur direct",
  manual: "Manuel",
};

export const CONTRACT_LABEL: Record<string, string> = {
  freelance: "Freelance",
  cdi: "CDI",
  cdd: "CDD",
  portage: "Portage",
  unknown: "?",
};
