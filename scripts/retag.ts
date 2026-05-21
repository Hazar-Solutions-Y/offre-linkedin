import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { parseEmail, type RawEmail } from "../src/lib/parser";

/**
 * Re-apply the parser on every offer in the DB. Use after improving
 * detection heuristics or after schema changes. Idempotent: re-running
 * on already-correct data is a no-op.
 *
 *   npm run retag
 */

const p = new PrismaClient();

interface Stats {
  total: number;
  changedContract: number;
  changedCompany: number;
  changedTitle: number;
  changedLocation: number;
  changedTjm: number;
  changedRemote: number;
  noChange: number;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  if (dryRun) console.log("(--dry-run) no DB writes");

  const offers = await p.offer.findMany({
    select: {
      id: true,
      source: true,
      company: true,
      title: true,
      contractType: true,
      location: true,
      remote: true,
      tjmMin: true,
      tjmMax: true,
      rawSubject: true,
      rawBodySnippet: true,
      gmailMessageId: true,
      gmailThreadId: true,
      receivedAt: true,
    },
  });

  const stats: Stats = {
    total: offers.length,
    changedContract: 0,
    changedCompany: 0,
    changedTitle: 0,
    changedLocation: 0,
    changedTjm: 0,
    changedRemote: 0,
    noChange: 0,
  };

  for (const o of offers) {
    // Reconstruct a RawEmail from the stored fields. The "sender" is unknown
    // at this point, so we use the source as a proxy (parseEmail dispatches
    // by sender; we route directly using a synthetic sender for each source).
    const senderBySource: Record<string, string> = {
      linkedin_alert: "jobalerts-noreply@linkedin.com",
      linkedin_jobs: "jobs-listings@linkedin.com",
      linkedin_message: "messages-noreply@linkedin.com",
      freework: "contact@free-work.com",
      recruiter: "recruiter@unknown.tld",
      manual: "recruiter@unknown.tld",
    };
    const raw: RawEmail = {
      messageId: o.gmailMessageId,
      threadId: o.gmailThreadId,
      sender: senderBySource[o.source] ?? "recruiter@unknown.tld",
      subject: o.rawSubject,
      snippet: o.rawBodySnippet ?? "",
      date: o.receivedAt.toISOString(),
    };

    const parsed = parseEmail(raw);

    const diffs: string[] = [];
    if (parsed.contractType !== o.contractType) {
      diffs.push(`contract ${o.contractType ?? "NULL"} → ${parsed.contractType ?? "NULL"}`);
      stats.changedContract += 1;
    }
    if ((parsed.company ?? null) !== (o.company ?? null)) {
      diffs.push(`company ${o.company ?? "NULL"} → ${parsed.company ?? "NULL"}`);
      stats.changedCompany += 1;
    }
    if (parsed.title !== o.title) {
      diffs.push(`title changed`);
      stats.changedTitle += 1;
    }
    if ((parsed.location ?? null) !== (o.location ?? null)) {
      diffs.push(`location ${o.location ?? "NULL"} → ${parsed.location ?? "NULL"}`);
      stats.changedLocation += 1;
    }
    if ((parsed.remote ?? null) !== (o.remote ?? null)) {
      diffs.push(`remote ${o.remote ?? "NULL"} → ${parsed.remote ?? "NULL"}`);
      stats.changedRemote += 1;
    }
    if ((parsed.tjmMin ?? null) !== (o.tjmMin ?? null) || (parsed.tjmMax ?? null) !== (o.tjmMax ?? null)) {
      diffs.push(`tjm ${o.tjmMin ?? "?"}-${o.tjmMax ?? "?"} → ${parsed.tjmMin ?? "?"}-${parsed.tjmMax ?? "?"}`);
      stats.changedTjm += 1;
    }

    if (diffs.length === 0) {
      stats.noChange += 1;
      continue;
    }

    console.log(`\n[${o.source}] ${o.title.slice(0, 60)}`);
    console.log(`  ${diffs.join(" · ")}`);

    if (!dryRun) {
      await p.offer.update({
        where: { id: o.id },
        data: {
          source: parsed.source,
          company: parsed.company,
          title: parsed.title,
          description: parsed.description,
          tjmMin: parsed.tjmMin,
          tjmMax: parsed.tjmMax,
          currency: parsed.currency,
          location: parsed.location,
          remote: parsed.remote,
          contractType: parsed.contractType,
        },
      });
    }
  }

  console.log("\n=== Stats ===");
  console.log(`Total scanned:       ${stats.total}`);
  console.log(`Changed contract:    ${stats.changedContract}`);
  console.log(`Changed company:     ${stats.changedCompany}`);
  console.log(`Changed title:       ${stats.changedTitle}`);
  console.log(`Changed location:    ${stats.changedLocation}`);
  console.log(`Changed remote:      ${stats.changedRemote}`);
  console.log(`Changed TJM:         ${stats.changedTjm}`);
  console.log(`No change:           ${stats.noChange}`);
  if (dryRun) console.log("\n(dry run, nothing written)");

  await p.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
