import { gmail_v1 } from "googleapis";
import { getGmailClient, gmailMessageUrl } from "./gmail";
import { parseEmail, shouldIngest, type RawEmail } from "./parser";
import { prisma } from "./db";

/**
 * Gmail search query — broad net for anything that smells like a job/mission
 * source. Newsletters and pure LinkedIn-network noise are filtered later by
 * `shouldIngest`.
 */
const DEFAULT_QUERY = [
  "from:jobalerts-noreply@linkedin.com",
  "OR from:jobs-listings@linkedin.com",
  "OR from:messages-noreply@linkedin.com",
  "OR from:contact@free-work.com",
  "OR from:no-reply@free-work.com",
  "OR (subject:(mission OR freelance OR opportunité OR opportunity OR TJM) -from:linkedin.com -from:malt.com)",
].join(" ");

/** Cap stored body text to keep DB rows lean and parser regex fast. */
const BODY_STORAGE_CAP = 3000;

export interface IngestOptions {
  query?: string;
  newerThanDays?: number;
  maxResults?: number;
}

export interface IngestResult {
  emailsScanned: number;
  offersCreated: number;
  offersSkipped: number;
  offersFailed: number;
  errors: string[];
  syncLogId: string;
}

function decodeHeader(
  headers: { name?: string | null; value?: string | null }[] | undefined,
  name: string
): string {
  if (!headers) return "";
  const h = headers.find((x) => x.name?.toLowerCase() === name.toLowerCase());
  return h?.value ?? "";
}

function parseFrom(fromHeader: string): string {
  // "Name <email@x.com>" -> "email@x.com"
  const m = fromHeader.match(/<([^>]+)>/);
  return (m ? m[1] : fromHeader).trim().toLowerCase();
}

function decodeBase64Url(data: string): string {
  try {
    return Buffer.from(data, "base64url").toString("utf-8");
  } catch {
    return Buffer.from(data, "base64").toString("utf-8");
  }
}

const HTML_ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&euro;": "€",
};

function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    // Block-level closers → real newlines (preserve paragraph structure)
    .replace(/<\/?(?:br|p|div|li|tr|h[1-6])[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, (e) => HTML_ENTITIES[e.toLowerCase()] ?? " ")
    .replace(/[͏​‌‍‎‏]/g, "") // strip LinkedIn invisible padding chars
    .replace(/[ \t]+/g, " ") // collapse horizontal whitespace only
    .replace(/[ \t]*\n[ \t]*/g, "\n") // trim spaces around newlines
    .replace(/\n{3,}/g, "\n\n") // cap consecutive newlines at 2
    .trim();
}

/**
 * Walk a Gmail MessagePart tree and return the best plain-text representation.
 * Preference: text/plain → text/html (stripped) → first available with body.
 */
function extractPlainBody(payload: gmail_v1.Schema$MessagePart | undefined): string {
  if (!payload) return "";

  // Try direct body content first
  if (payload.body?.data) {
    const decoded = decodeBase64Url(payload.body.data);
    if (payload.mimeType?.startsWith("text/html")) return stripHtml(decoded);
    if (payload.mimeType?.startsWith("text/plain")) {
      return decoded
        .replace(/[͏​‌‍‎‏]/g, "")
        .replace(/[ \t]+/g, " ")
        .replace(/[ \t]*\n[ \t]*/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    }
  }

  // Multipart: prefer text/plain, then text/html
  if (payload.parts && payload.parts.length > 0) {
    for (const part of payload.parts) {
      if (part.mimeType === "text/plain" && part.body?.data) {
        return decodeBase64Url(part.body.data)
          .replace(/[͏​‌‍‎‏]/g, "")
          .replace(/[ \t]+/g, " ")
          .replace(/[ \t]*\n[ \t]*/g, "\n")
          .replace(/\n{3,}/g, "\n\n")
          .trim();
      }
    }
    for (const part of payload.parts) {
      if (part.mimeType === "text/html" && part.body?.data) {
        return stripHtml(decodeBase64Url(part.body.data));
      }
    }
    // Recurse for nested multipart/alternative
    for (const part of payload.parts) {
      const found = extractPlainBody(part);
      if (found) return found;
    }
  }

  return "";
}

export async function ingest(options: IngestOptions = {}): Promise<IngestResult> {
  const { query = DEFAULT_QUERY, newerThanDays = 30, maxResults = 200 } = options;
  const fullQuery = `(${query}) newer_than:${newerThanDays}d`;

  const syncLog = await prisma.syncLog.create({ data: {} });

  const result: IngestResult = {
    emailsScanned: 0,
    offersCreated: 0,
    offersSkipped: 0,
    offersFailed: 0,
    errors: [],
    syncLogId: syncLog.id,
  };

  try {
    const gmail = await getGmailClient();

    const messageIds: string[] = [];
    let pageToken: string | undefined = undefined;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const list: { data: { messages?: Array<{ id?: string | null }>; nextPageToken?: string | null } } =
        await gmail.users.messages.list({
          userId: "me",
          q: fullQuery,
          maxResults: Math.min(100, maxResults - messageIds.length),
          pageToken,
        });
      for (const m of list.data.messages ?? []) {
        if (m.id) messageIds.push(m.id);
        if (messageIds.length >= maxResults) break;
      }
      const next = list.data.nextPageToken ?? undefined;
      if (!next || messageIds.length >= maxResults) break;
      pageToken = next;
    }

    result.emailsScanned = messageIds.length;

    const existing = await prisma.offer.findMany({
      where: { gmailMessageId: { in: messageIds } },
      select: { gmailMessageId: true },
    });
    const existingSet = new Set(existing.map((o) => o.gmailMessageId));
    const newIds = messageIds.filter((id) => !existingSet.has(id));
    result.offersSkipped += existingSet.size;

    for (const id of newIds) {
      try {
        // Fetch FULL message (not just metadata) so we can extract body text
        // for parser heuristics — snippet is too short to detect contract type.
        const msg = await gmail.users.messages.get({
          userId: "me",
          id,
          format: "full",
        });

        const headers = msg.data.payload?.headers ?? [];
        const fromRaw = decodeHeader(headers, "From");
        const subject = decodeHeader(headers, "Subject");
        const dateStr = decodeHeader(headers, "Date");
        const sender = parseFrom(fromRaw);

        const fullBody = extractPlainBody(msg.data.payload ?? undefined);
        const bodyForParser = fullBody || msg.data.snippet || "";
        const bodyForStorage = bodyForParser.slice(0, BODY_STORAGE_CAP);

        const raw: RawEmail = {
          messageId: id,
          threadId: msg.data.threadId ?? id,
          sender,
          subject,
          snippet: bodyForParser,
          date: dateStr,
        };

        if (!shouldIngest(raw)) {
          result.offersSkipped += 1;
          continue;
        }

        const parsed = parseEmail(raw);
        const receivedAt = dateStr ? new Date(dateStr) : new Date();

        await prisma.offer.create({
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
            tags: JSON.stringify(parsed.tags),
            status: "new",
            receivedAt,
            gmailMessageId: id,
            gmailThreadId: raw.threadId,
            gmailUrl: gmailMessageUrl(id),
            rawSubject: parsed.rawSubject,
            rawBodySnippet: bodyForStorage || parsed.rawBodySnippet,
          },
        });
        result.offersCreated += 1;
      } catch (err) {
        result.offersFailed += 1;
        result.errors.push(`${id}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    await prisma.syncLog.update({
      where: { id: syncLog.id },
      data: {
        finishedAt: new Date(),
        emailsScanned: result.emailsScanned,
        offersCreated: result.offersCreated,
        offersSkipped: result.offersSkipped,
        offersFailed: result.offersFailed,
        errors: result.errors.length ? JSON.stringify(result.errors) : null,
      },
    });

    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await prisma.syncLog.update({
      where: { id: syncLog.id },
      data: {
        finishedAt: new Date(),
        errors: JSON.stringify([message]),
      },
    });
    result.errors.push(message);
    throw err;
  }
}
