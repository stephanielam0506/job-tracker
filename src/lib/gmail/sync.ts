import { prisma } from "@/lib/db";
import {
  getFreshAccessToken,
  listMessages,
  getMessage,
  ReauthRequiredError,
} from "./client";
import { extractPlainText, extractFromAddress, extractHeader } from "./mime";

const GMAIL_SEARCH_QUERY = [
  "newer_than:90d",
  "-in:chat",
  "-category:{promotions social}",
  '(subject:(application OR interview OR "thank you for applying" OR assessment OR offer OR position OR recruiter OR "next steps")',
  "OR from:(greenhouse.io OR lever.co OR myworkday.com OR ashbyhq.com OR icims.com OR smartrecruiters.com OR no-reply))",
].join(" ");

const FETCH_CONCURRENCY = 5;

export async function runSync(userId: string): Promise<void> {
  const syncState = await prisma.syncState.upsert({
    where: { userId },
    create: { userId, status: "running", progressPhase: "fetching" },
    update: {
      status: "running",
      progressPhase: "fetching",
      progressFetched: 0,
      progressTotal: 0,
      lastError: null,
    },
  });

  try {
    const accessToken = await getFreshAccessToken(userId);

    const query = buildQuery(syncState.lastSyncedAt);
    const messageIds = await fetchAllMessageIds(accessToken, query);

    const existingGmailIds = new Set(
      (
        await prisma.email.findMany({
          where: { userId, gmailId: { in: messageIds.map((m) => m.id) } },
          select: { gmailId: true },
        })
      ).map((e) => e.gmailId)
    );

    const newMessages = messageIds.filter((m) => !existingGmailIds.has(m.id));

    await prisma.syncState.update({
      where: { userId },
      data: { progressTotal: newMessages.length },
    });

    if (newMessages.length === 0) {
      await prisma.syncState.update({
        where: { userId },
        data: {
          status: "idle",
          progressPhase: null,
          lastSyncedAt: new Date(),
        },
      });
      return;
    }

    await fetchAndStoreEmails(userId, accessToken, newMessages);

    await prisma.syncState.update({
      where: { userId },
      data: {
        status: "idle",
        progressPhase: null,
        lastSyncedAt: new Date(),
      },
    });
  } catch (error) {
    const message =
      error instanceof ReauthRequiredError
        ? "reauth"
        : error instanceof Error
          ? error.message.slice(0, 500)
          : "Unknown error";

    await prisma.syncState.update({
      where: { userId },
      data: { status: "error", lastError: message, progressPhase: null },
    });
  }
}

function buildQuery(lastSyncedAt: Date | null): string {
  if (!lastSyncedAt) return GMAIL_SEARCH_QUERY;

  const overlapDate = new Date(lastSyncedAt.getTime() - 86_400_000);
  const afterTimestamp = Math.floor(overlapDate.getTime() / 1000);
  return GMAIL_SEARCH_QUERY.replace(
    "newer_than:90d",
    `after:${afterTimestamp}`
  );
}

async function fetchAllMessageIds(
  accessToken: string,
  query: string
): Promise<{ id: string; threadId: string }[]> {
  const allMessages: { id: string; threadId: string }[] = [];
  let pageToken: string | undefined;

  do {
    const response = await listMessages(accessToken, query, pageToken);
    if (response.messages) {
      allMessages.push(...response.messages);
    }
    pageToken = response.nextPageToken;
  } while (pageToken);

  return allMessages;
}

async function fetchAndStoreEmails(
  userId: string,
  accessToken: string,
  messages: { id: string; threadId: string }[]
): Promise<void> {
  let fetched = 0;

  for (let i = 0; i < messages.length; i += FETCH_CONCURRENCY) {
    const batch = messages.slice(i, i + FETCH_CONCURRENCY);
    const results = await Promise.allSettled(
      batch.map((msg) => getMessage(accessToken, msg.id))
    );

    for (const result of results) {
      if (result.status === "rejected") {
        console.error("Failed to fetch message:", result.reason);
        continue;
      }

      const msg = result.value;
      const bodyText = extractPlainText(msg.payload);
      const from = extractFromAddress(msg.payload);
      const subject = extractHeader(msg.payload, "Subject") ?? "(no subject)";

      await prisma.email.upsert({
        where: { userId_gmailId: { userId, gmailId: msg.id } },
        create: {
          userId,
          gmailId: msg.id,
          threadId: msg.threadId,
          fromAddress: from,
          subject,
          snippet: msg.snippet,
          internalDate: new Date(parseInt(msg.internalDate, 10)),
          bodyText: bodyText ?? msg.snippet,
        },
        update: {},
      });
    }

    fetched += batch.length;
    await prisma.syncState.update({
      where: { userId },
      data: { progressFetched: Math.min(fetched, messages.length) },
    });
  }
}
