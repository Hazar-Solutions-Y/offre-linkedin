import type { Profile } from "./types";

export const profile: Profile = {
  name: "Khaled Ebdelli",
  title: "Lead Developer · Full Stack JavaScript",
  company: "Hazar Solutions",
  tagline: "Lead Developer · Full Stack JavaScript",
  description:
    "Full Stack JavaScript Engineer with 10+ years of experience designing, developing, and architecting high-impact web and mobile solutions. Specialized in the Node.js / NestJS / React.js / TypeScript ecosystem.",
  email: "khaled.ebdelli@hazar-solutions.com",
  phone: process.env.CONTACT_PHONE ?? "",
  location: "France",
  linkedin: "https://linkedin.com/in/khaled-ebdelli-716288158",
  website: "https://hazar-solutions.com",
  github: "https://github.com",
};
