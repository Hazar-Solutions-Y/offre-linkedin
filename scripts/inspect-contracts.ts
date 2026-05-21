import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";

const p = new PrismaClient();

async function main() {
  const grouped = await p.offer.groupBy({
    by: ["contractType"],
    _count: { _all: true },
  });
  console.log("\n=== Distribution contractType en base ===");
  for (const g of grouped) {
    console.log(`  ${g.contractType ?? "NULL"}: ${g._count._all}`);
  }

  console.log("\n=== 10 offres taggées 'freelance' (vérif détection) ===");
  const fl = await p.offer.findMany({
    where: { contractType: "freelance" },
    take: 10,
    orderBy: { receivedAt: "desc" },
    select: { source: true, company: true, rawSubject: true, rawBodySnippet: true },
  });
  for (const o of fl) {
    console.log(`\n[${o.source}] ${o.company ?? "—"}`);
    console.log(`  sujet: ${o.rawSubject}`);
    console.log(`  snippet: ${o.rawBodySnippet?.slice(0, 200)}…`);
  }

  console.log("\n=== 10 offres taggées 'cdi' ===");
  const cdi = await p.offer.findMany({
    where: { contractType: "cdi" },
    take: 10,
    orderBy: { receivedAt: "desc" },
    select: { source: true, company: true, rawSubject: true, rawBodySnippet: true },
  });
  for (const o of cdi) {
    console.log(`\n[${o.source}] ${o.company ?? "—"}`);
    console.log(`  sujet: ${o.rawSubject}`);
    console.log(`  snippet: ${o.rawBodySnippet?.slice(0, 200)}…`);
  }

  console.log("\n=== 10 offres NULL (pas détecté) ===");
  const nul = await p.offer.findMany({
    where: { contractType: null },
    take: 10,
    orderBy: { receivedAt: "desc" },
    select: { source: true, company: true, rawSubject: true, rawBodySnippet: true },
  });
  for (const o of nul) {
    console.log(`\n[${o.source}] ${o.company ?? "—"}`);
    console.log(`  sujet: ${o.rawSubject}`);
    console.log(`  snippet: ${o.rawBodySnippet?.slice(0, 200)}…`);
  }

  await p.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
