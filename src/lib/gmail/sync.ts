import { prisma } from "@/lib/db";
import {
  getFreshAccessToken,
  listMessages,
  getMessage,
  ReauthRequiredError,
} from "./client";
import { extractPlainText, extractFromAddress, extractHeader } from "./mime";
import { classifyEmails } from "@/lib/llm/classify";
import { extractEmails } from "@/lib/llm/extract";
import {
  computeMergeActions,
  normalizeCompany,
  normalizeRole,
  type EmailWithExtraction,
  type ExistingApplication,
} from "@/lib/applications/merge";
import type { ApplicationStatus } from "@/lib/types";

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

    await classifyAndExtract(userId);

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

async function classifyAndExtract(userId: string): Promise<void> {
  await prisma.syncState.update({
    where: { userId },
    data: { progressPhase: "classifying" },
  });

  const unclassifiedEmails = await prisma.email.findMany({
    where: { userId, isJobRelated: null },
    select: { id: true, gmailId: true, fromAddress: true, subject: true, snippet: true },
  });

  if (unclassifiedEmails.length > 0) {
    const classificationInput = unclassifiedEmails.map((e) => ({
      id: e.gmailId,
      from: e.fromAddress,
      subject: e.subject,
      snippet: e.snippet,
    }));

    const classifications = await classifyEmails(classificationInput);

    for (const result of classifications) {
      const email = unclassifiedEmails.find((e) => e.gmailId === result.id);
      if (email) {
        await prisma.email.update({
          where: { id: email.id },
          data: {
            isJobRelated: result.isJobRelated,
            emailType: result.emailType,
            classifiedAt: new Date(),
          },
        });
      }
    }
  }

  await prisma.syncState.update({
    where: { userId },
    data: { progressPhase: "extracting" },
  });

  const jobRelatedEmails = await prisma.email.findMany({
    where: { userId, isJobRelated: true, extractedAt: null },
    select: {
      id: true,
      gmailId: true,
      fromAddress: true,
      subject: true,
      bodyText: true,
      internalDate: true,
    },
  });

  if (jobRelatedEmails.length > 0) {
    const extractionInput = jobRelatedEmails.map((e) => ({
      id: e.gmailId,
      from: e.fromAddress,
      subject: e.subject,
      bodyText: e.bodyText ?? e.subject,
    }));

    const extractions = await extractEmails(extractionInput);

    const emailsWithExtractions: EmailWithExtraction[] = [];

    for (const email of jobRelatedEmails) {
      const extraction = extractions.get(email.gmailId);
      if (extraction) {
        await prisma.email.update({
          where: { id: email.id },
          data: {
            extractedAt: new Date(),
            extractionJson: JSON.stringify(extraction),
          },
        });

        emailsWithExtractions.push({
          id: email.id,
          gmailId: email.gmailId,
          internalDate: email.internalDate,
          extractionResult: extraction,
        });
      }
    }

    if (emailsWithExtractions.length > 0) {
      const existingApps = await prisma.application.findMany({
        where: { userId },
        select: {
          id: true,
          companyNormalized: true,
          roleNormalized: true,
          status: true,
          statusIsManual: true,
        },
      });

      const mergeActions = computeMergeActions(
        emailsWithExtractions,
        existingApps as ExistingApplication[]
      );

      for (const action of mergeActions) {
        if (action.type === "create") {
          const app = await prisma.application.create({
            data: {
              userId,
              company: action.company,
              companyNormalized: action.companyNormalized,
              role: action.role,
              roleNormalized: action.roleNormalized,
              status: action.newStatus ?? "APPLIED",
              appliedDate: action.emailDate,
              lastEmailDate: action.emailDate,
            },
          });

          await prisma.email.update({
            where: { id: action.emailId },
            data: { applicationId: app.id },
          });
        } else if (action.type === "update" && action.applicationId) {
          const updateData: Record<string, unknown> = {};
          if (action.newStatus) updateData.status = action.newStatus;
          updateData.lastEmailDate = action.emailDate;

          if (Object.keys(updateData).length > 0) {
            await prisma.application.update({
              where: { id: action.applicationId },
              data: updateData,
            });
          }

          await prisma.email.update({
            where: { id: action.emailId },
            data: { applicationId: action.applicationId },
          });
        }
      }
    }
  }
}
