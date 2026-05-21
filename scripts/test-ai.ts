import "dotenv/config";
import { streamSuggestion } from "../src/lib/ai";

const fakeOffer = {
  title: "Senior Fullstack JS / Agentic Coding",
  company: "Pytheas Capital",
  rawSubject: "Senior Fullstack JS / Agentic Coding at Pytheas Capital - TRESO2",
  rawBodySnippet:
    "Nous recherchons une développeuse ou un développeur Senior pour intervenir sur notre produit TRESO2. Stack Node.js / NestJS / React. Mission freelance 6 mois renouvelable, démarrage immédiat. TJM à discuter.",
  source: "linkedin_alert",
  contractType: "freelance",
  location: "Paris",
  remote: "hybrid",
  tjmMin: null,
  tjmMax: null,
};

async function main() {
  const kind = (process.argv[2] ?? "reply") as
    | "reply"
    | "questions"
    | "match"
    | "tjm";
  console.log(`\n=== ${kind.toUpperCase()} ===\n`);
  for await (const chunk of streamSuggestion(kind, fakeOffer)) {
    process.stdout.write(chunk);
  }
  console.log("\n");
}

main().catch((e) => {
  console.error("ERR:", e.message);
  process.exit(1);
});
