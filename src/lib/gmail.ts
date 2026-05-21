import { google, gmail_v1 } from "googleapis";
import { OAuth2Client } from "google-auth-library";
import { loadTokens, saveTokens } from "./gmail-storage";

const SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"];

function getClientCredentials() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ?? "http://localhost:3000/api/auth/google/callback";
  if (!clientId || !clientSecret) {
    throw new Error(
      "Missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET in .env. See README for setup steps."
    );
  }
  return { clientId, clientSecret, redirectUri };
}

export function buildOAuthClient(): OAuth2Client {
  const { clientId, clientSecret, redirectUri } = getClientCredentials();
  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export function getAuthUrl(): string {
  const oauth2Client = buildOAuthClient();
  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: SCOPES,
    prompt: "consent", // force refresh_token on every connect
    include_granted_scopes: true,
  });
}

export async function exchangeCode(code: string): Promise<{ email?: string }> {
  const oauth2Client = buildOAuthClient();
  const { tokens } = await oauth2Client.getToken(code);
  if (!tokens.refresh_token) {
    throw new Error("No refresh_token returned by Google. Try revoking app access and reconnecting.");
  }
  oauth2Client.setCredentials(tokens);

  // Fetch user email for display
  let email: string | undefined;
  try {
    const userinfo = await google.oauth2({ version: "v2", auth: oauth2Client }).userinfo.get();
    email = userinfo.data.email ?? undefined;
  } catch {
    // ignore; not critical
  }

  await saveTokens({
    refresh_token: tokens.refresh_token,
    access_token: tokens.access_token ?? undefined,
    expiry_date: tokens.expiry_date ?? undefined,
    scope: tokens.scope ?? undefined,
    token_type: tokens.token_type ?? undefined,
    email,
  });

  return { email };
}

export async function getAuthedClient(): Promise<OAuth2Client> {
  const stored = await loadTokens();
  if (!stored) {
    throw new Error("Gmail not connected. Visit /setup to connect your Google account.");
  }
  const oauth2Client = buildOAuthClient();
  oauth2Client.setCredentials({
    refresh_token: stored.refresh_token,
    access_token: stored.access_token,
    expiry_date: stored.expiry_date,
    scope: stored.scope,
    token_type: stored.token_type,
  });

  // Persist refreshed tokens
  oauth2Client.on("tokens", (newTokens) => {
    saveTokens({
      refresh_token: newTokens.refresh_token ?? stored.refresh_token,
      access_token: newTokens.access_token ?? stored.access_token,
      expiry_date: newTokens.expiry_date ?? stored.expiry_date,
      scope: newTokens.scope ?? stored.scope,
      token_type: newTokens.token_type ?? stored.token_type,
      email: stored.email,
    }).catch((err) => console.error("Failed to persist refreshed tokens", err));
  });

  return oauth2Client;
}

export async function getGmailClient(): Promise<gmail_v1.Gmail> {
  const auth = await getAuthedClient();
  return google.gmail({ version: "v1", auth });
}

export async function isConnected(): Promise<boolean> {
  const stored = await loadTokens();
  return stored !== null;
}

export async function getConnectedEmail(): Promise<string | null> {
  const stored = await loadTokens();
  return stored?.email ?? null;
}

/** Build a Gmail web URL for a given message id. */
export function gmailMessageUrl(messageId: string): string {
  return `https://mail.google.com/mail/u/0/#inbox/${messageId}`;
}
