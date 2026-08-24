import { JobDecision } from "@prisma/client";
import { prisma } from "@/lib/db";

export async function getJobDiscoveryData(userId: string, decision?: JobDecision) {
  const listings = await prisma.jobListing.findMany({
    where: {
      userId,
      ...(decision ? { decision } : {}),
    },
    include: {
      snapshots: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      linkedApplication: {
        select: {
          id: true,
          status: true,
        },
      },
    },
    orderBy: { lastSeen: "desc" },
  });

  const counts = await prisma.jobListing.groupBy({
    by: ["decision"],
    where: { userId },
    _count: { _all: true },
  });

  return {
    listings,
    counts: {
      all: listings.length,
      saved: counts.find((entry) => entry.decision === JobDecision.SAVED)?._count._all ?? 0,
      skipped: counts.find((entry) => entry.decision === JobDecision.SKIPPED)?._count._all ?? 0,
      applied: counts.find((entry) => entry.decision === JobDecision.APPLIED)?._count._all ?? 0,
    },
  };
}

export type JobDiscoveryData = Awaited<ReturnType<typeof getJobDiscoveryData>>;
