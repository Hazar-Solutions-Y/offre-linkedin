import { promises as fs } from "node:fs";
import path from "node:path";

const TOKEN_FILE = path.join(process.cwd(), ".gmail-token.json");

export interface StoredTokens {
  refresh_token: string;
  access_token?: string;
  expiry_date?: number;
  scope?: string;
  token_type?: string;
  email?: string;
  saved_at: string;
}

export async function saveTokens(tokens: Omit<StoredTokens, "saved_at">): Promise<void> {
  const payload: StoredTokens = { ...tokens, saved_at: new Date().toISOString() };
  await fs.writeFile(TOKEN_FILE, JSON.stringify(payload, null, 2), { mode: 0o600 });
}

export async function loadTokens(): Promise<StoredTokens | null> {
  try {
    const raw = await fs.readFile(TOKEN_FILE, "utf8");
    return JSON.parse(raw) as StoredTokens;
  } catch (err: unknown) {
    if (typeof err === "object" && err !== null && "code" in err && (err as { code: string }).code === "ENOENT") {
      return null;
    }
    throw err;
  }
}

export async function clearTokens(): Promise<void> {
  try {
    await fs.unlink(TOKEN_FILE);
  } catch {
    // ignore
  }
}
