import { prisma } from "@/lib/db";

export const MODEL_CATALOG = [
  { key: "applications", name: "Application", purpose: "The user’s tracked role and its manually editable workflow status." },
  { key: "emails", name: "Email", purpose: "Gmail-derived application messages; explorer shows metadata only, never message bodies." },
  { key: "weeklyPlans", name: "WeeklyPlan", purpose: "A Hong Kong-week focus with Apply, Connect, and Build targets." },
  { key: "jobListings", name: "JobListing", purpose: "A canonical, user-owned discovered role linked to its current decision and application." },
  { key: "jobSnapshots", name: "JobSnapshot", purpose: "A content-hashed source record preserving what an imported listing said at collection time." },
  { key: "searchProfiles", name: "SearchProfile", purpose: "Reusable Greenhouse or Lever public-feed configuration; scheduling is disabled in this milestone." },
  { key: "searchRuns", name: "SearchRun", purpose: "Provenance for each user-triggered public-feed import and its summary counts." },
  { key: "resumes", name: "ResumeDocument", purpose: "Private resume metadata; the actual document is not exposed in this explorer." },
  { key: "candidateDocuments", name: "CandidateDocument", purpose: "Version-aware CV extraction scaffold for a later review-and-approval workflow." },
  { key: "candidateEvidence", name: "CandidateEvidence", purpose: "Verified fact and project-evidence scaffold for explainable fit claims." },
  { key: "jobRequirements", name: "JobRequirement", purpose: "Structured responsibility, qualification, and constraint scaffold tied to a job snapshot." },
  { key: "jobAnalyses", name: "JobAnalysis", purpose: "Transparent future scoring, fit-label, evidence, and gap-analysis scaffold." },
] as const;

export async function getDataModelExplorer(userId: string) {
  const [
    applications,
    emails,
    weeklyPlans,
    jobListings,
    jobSnapshots,
    searchProfiles,
    searchRuns,
    resumes,
    candidateDocuments,
    candidateEvidence,
    jobRequirements,
    jobAnalyses,
    sampleListings,
    sampleRuns,
  ] = await Promise.all([
    prisma.application.count({ where: { userId } }),
    prisma.email.count({ where: { userId } }),
    prisma.weeklyPlan.count({ where: { userId } }),
    prisma.jobListing.count({ where: { userId } }),
    prisma.jobSnapshot.count({ where: { listing: { userId } } }),
    prisma.searchProfile.count({ where: { userId } }),
    prisma.searchRun.count({ where: { userId } }),
    prisma.resumeDocument.count({ where: { userId } }),
    prisma.candidateDocument.count({ where: { userId } }),
    prisma.candidateEvidence.count({ where: { userId } }),
    prisma.jobRequirement.count({ where: { snapshot: { listing: { userId } } } }),
    prisma.jobAnalysis.count({ where: { snapshot: { listing: { userId } } } }),
    prisma.jobListing.findMany({
      where: { userId },
      select: { id: true, source: true, title: true, company: true, location: true, decision: true, lastSeen: true, _count: { select: { snapshots: true } } },
      orderBy: { lastSeen: "desc" },
      take: 8,
    }),
    prisma.searchRun.findMany({
      where: { userId },
      select: { id: true, source: true, status: true, received: true, valid: true, newListings: true, newSnapshots: true, startedAt: true, errorSummary: true },
      orderBy: { startedAt: "desc" },
      take: 6,
    }),
  ]);

  const counts = { applications, emails, weeklyPlans, jobListings, jobSnapshots, searchProfiles, searchRuns, resumes, candidateDocuments, candidateEvidence, jobRequirements, jobAnalyses };
  return { counts, sampleListings, sampleRuns };
}
