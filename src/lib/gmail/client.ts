import { prisma } from "@/lib/db";

const GMAIL_API_BASE = "https://gmail.googleapis.com/gmail/v1/users/me";

export class ReauthRequiredError extends Error {
  constructor() {
    super("Gmail access expired. Please reconnect your account.");
    this.name = "ReauthRequiredError";
  }
}

export async function getFreshAccessToken(userId: string): Promise<string> {
  const account = await prisma.account.findFirstOrThrow({
    where: { userId, provider: "google" },
  });

  if (!account.access_token) {
    throw new ReauthRequiredError();
  }

  if (account.expires_at && account.expires_at * 1000 > Date.now() + 60_000) {
    return account.access_token;
  }

  if (!account.refresh_token) {
    throw new ReauthRequiredError();
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: account.refresh_token,
      grant_type: "refresh_token",
    }),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    if (body.error === "invalid_grant") {
      throw new ReauthRequiredError();
    }
    throw new Error(`Token refresh failed: ${response.status} ${JSON.stringify(body)}`);
  }

  const tokens = await response.json();

  await prisma.account.update({
    where: { id: account.id },
    data: {
      access_token: tokens.access_token,
      expires_at: Math.floor(Date.now() / 1000) + tokens.expires_in,
    },
  });

  return tokens.access_token;
}

export interface GmailMessageListResponse {
  messages?: { id: string; threadId: string }[];
  nextPageToken?: string;
  resultSizeEstimate?: number;
}

export interface GmailMessageResponse {
  id: string;
  threadId: string;
  internalDate: string;
  snippet: string;
  payload: GmailPayload;
}

export interface GmailPayload {
  mimeType: string;
  headers: { name: string; value: string }[];
  body: { size: number; data?: string; attachmentId?: string };
  parts?: GmailPayload[];
}

export async function listMessages(
  accessToken: string,
  query: string,
  pageToken?: string
): Promise<GmailMessageListResponse> {
  const params = new URLSearchParams({ q: query, maxResults: "100" });
  if (pageToken) params.set("pageToken", pageToken);

  const response = await gmailFetch(
    `${GMAIL_API_BASE}/messages?${params}`,
    accessToken
  );
  return response.json();
}

export async function getMessage(
  accessToken: string,
  messageId: string
): Promise<GmailMessageResponse> {
  const response = await gmailFetch(
    `${GMAIL_API_BASE}/messages/${messageId}?format=full`,
    accessToken
  );
  return response.json();
}

async function gmailFetch(
  url: string,
  accessToken: string,
  retries = 3
): Promise<Response> {
  for (let attempt = 0; attempt < retries; attempt++) {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (response.ok) return response;

    if (response.status === 429 || response.status >= 500) {
      const retryAfter = response.headers.get("Retry-After");
      const delay = retryAfter
        ? parseInt(retryAfter, 10) * 1000
        : Math.min(1000 * 2 ** attempt, 30_000);
      await sleep(delay);
      continue;
    }

    throw new Error(`Gmail API error: ${response.status} ${await response.text()}`);
  }

  throw new Error("Gmail API: max retries exceeded");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
