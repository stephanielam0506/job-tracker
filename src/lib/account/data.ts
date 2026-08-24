import { prisma } from "@/lib/db";
import { parsePreferenceList } from "@/lib/account/profile";

export async function getAccountData(userId: string) {
  const [user, profile, resumes] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    }),
    prisma.userProfile.findUnique({ where: { userId } }),
    prisma.resumeDocument.findMany({
      where: { userId },
      select: {
        id: true,
        fileName: true,
        contentType: true,
        sizeBytes: true,
        isCurrent: true,
        uploadedAt: true,
      },
      orderBy: { uploadedAt: "desc" },
    }),
  ]);

  return {
    profile: {
      displayName: user?.name ?? "",
      headline: profile?.headline ?? "",
      preferredJobTitles: parsePreferenceList(profile?.preferredJobTitles),
      preferredLocations: parsePreferenceList(profile?.preferredLocations),
      preferredJobTypes: parsePreferenceList(profile?.preferredJobTypes),
      workArrangement: profile?.workArrangement ?? "",
      minimumSalary: profile?.minimumSalary ?? "",
      searchNotes: profile?.searchNotes ?? "",
      receiveJobAlerts: profile?.receiveJobAlerts ?? true,
      receiveWeeklyReview: profile?.receiveWeeklyReview ?? true,
    },
    resumes,
  };
}

export type AccountData = Awaited<ReturnType<typeof getAccountData>>;
