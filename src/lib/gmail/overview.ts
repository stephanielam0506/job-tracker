import { prisma } from "@/lib/db";

export async function getGmailOverview(userId: string) {
  const [googleAccount, syncState, jobEmails, interviewEmails, offerEmails, applications] = await Promise.all([
    prisma.account.findFirst({
      where: { userId, provider: "google" },
      select: { id: true, refresh_token: true },
    }),
    prisma.syncState.findUnique({ where: { userId } }),
    prisma.email.count({ where: { userId, isJobRelated: true } }),
    prisma.email.count({ where: { userId, emailType: { in: ["interview", "oa"] } } }),
    prisma.email.count({ where: { userId, emailType: "offer" } }),
    prisma.application.count({ where: { userId } }),
  ]);

  return {
    connected: Boolean(googleAccount?.refresh_token),
    sync: syncState
      ? {
          status: syncState.status,
          phase: syncState.progressPhase,
          fetched: syncState.progressFetched,
          total: syncState.progressTotal,
          lastSyncedAt: syncState.lastSyncedAt,
          lastError: syncState.lastError,
        }
      : null,
    jobEmails,
    interviewEmails,
    offerEmails,
    applications,
  };
}

export type GmailOverview = Awaited<ReturnType<typeof getGmailOverview>>;
