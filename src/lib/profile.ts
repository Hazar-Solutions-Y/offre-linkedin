/**
 * Khaled's profile — used by the AI prompts so suggestions stay grounded
 * in his actual stack, level, and preferences. Edit here if anything
 * changes (location, target TJM, contract preference, etc.).
 */

export const PROFILE = {
  name: "Khaled Ebdelli",
  title: "Lead Developer / Full Stack JavaScript",
  experienceYears: 10,
  location: "France",
  remotePreference: "Remote ou hybride Paris",
  contractPreference: "Freelance",
  targetTjmRange: { min: 550, max: 750, currency: "EUR" },
  stack: {
    primary: ["Node.js", "NestJS", "TypeScript", "React", "Next.js"],
    backend: ["Spring Boot (Java 21)", "Prisma", "PostgreSQL", "Redis", "BullMQ"],
    devops: ["Docker", "Kubernetes", "AWS", "Terraform", "CI/CD"],
    testing: ["Jest", "Playwright"],
  },
  notableClients: [
    "GE HealthCare (Healthcare critique, HIPAA)",
    "Datatys (SaaS monitoring, microservices, K8s)",
    "Société Générale (Banking, PCI DSS)",
    "SLIB (Post-trade financial)",
    "CISIRH (Government)",
  ],
  personalProject:
    "DropFlow — plateforme dropshipping multi-vendeurs en microservices (Spring Cloud Gateway + NestJS + Next.js 15 + React 19, Stripe, Gemini AI)",
  languages: [
    { name: "Français", level: "Natif" },
    { name: "Anglais", level: "Professionnel" },
  ],
} as const;

export function profileSummary(): string {
  const p = PROFILE;
  return [
    `Profil: ${p.title}, ${p.experienceYears}+ ans, basé en ${p.location}.`,
    `Stack principale: ${p.stack.primary.join(", ")}.`,
    `Stack backend additionnelle: ${p.stack.backend.join(", ")}.`,
    `DevOps: ${p.stack.devops.join(", ")}.`,
    `Préférence: ${p.contractPreference}, ${p.remotePreference}.`,
    `Fourchette TJM visée: ${p.targetTjmRange.min}-${p.targetTjmRange.max} ${p.targetTjmRange.currency}/jour.`,
    `Clients passés: ${p.notableClients.join(" · ")}.`,
    `Side project: ${p.personalProject}.`,
  ].join("\n");
}
