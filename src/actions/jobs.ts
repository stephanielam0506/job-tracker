"use server";

import { JobDecision, SearchRunStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { normalizeCompany, normalizeRole } from "@/lib/applications/merge";
import { getSessionUser } from "@/lib/session";
import {
  fetchAuthorizedSourceJobs,
  type AuthorizedSourceInput,
  validateAuthorizedSourceInput,
} from "@/lib/jobs/authorized-sources";
import {
  buildContentHash,
  getImportArray,
  MAX_IMPORTED_JOBS,
  MAX_JOB_NOTE_LENGTH,
  validateImportedJob,
} from "@/lib/jobs/import";

export interface ImportSummary {
  received: number;
  valid: number;
  rejected: number;
  newListings: number;
  newSnapshots: number;
  unchanged: number;
  errors: string[];
}

export interface ManualJobInput {
  title: string;
  company: string;
  location?: string;
  salary?: string;
  originalUrl: string;
  description?: string;
}

function revalidateJobRoutes() {
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/weekly-compass");
  revalidatePath("/sources");
  revalidatePath("/data-models");
}

async function persistJobs(
  userId: string,
  rawJobs: unknown[],
  source = "JobsDB user import"
): Promise<ImportSummary> {
  if (rawJobs.length > MAX_IMPORTED_JOBS) {
    throw new Error(`Each import is limited to ${MAX_IMPORTED_JOBS} jobs.`);
  }

  const summary: ImportSummary = {
    received: rawJobs.length,
    valid: 0,
    rejected: 0,
    newListings: 0,
    newSnapshots: 0,
    unchanged: 0,
    errors: [],
  };

  for (const rawJob of rawJobs) {
    const result = validateImportedJob(rawJob, source);
    if (!result.job) {
      summary.rejected++;
      if (summary.errors.length < 5 && result.error) summary.errors.push(result.error);
      continue;
    }

    summary.valid++;
    const job = result.job;
    const contentHash = buildContentHash(job);
    const now = new Date();

    const existing = await prisma.jobListing.findUnique({
      where: {
        userId_source_sourceKey: {
          userId,
          source: job.source,
          sourceKey: job.sourceKey,
        },
      },
    });

    const listing = existing
      ? await prisma.jobListing.update({
          where: { id: existing.id },
          data: {
            title: job.title,
            company: job.company,
            companyNormalized: normalizeCompany(job.company),
            roleNormalized: normalizeRole(job.title),
            location: job.location,
            originalUrl: job.jobUrl,
            lastSeen: now,
          },
        })
      : await prisma.jobListing.create({
          data: {
            userId,
            source: job.source,
            sourceKey: job.sourceKey,
            title: job.title,
            company: job.company,
            companyNormalized: normalizeCompany(job.company),
            roleNormalized: normalizeRole(job.title),
            location: job.location,
            originalUrl: job.jobUrl,
            firstSeen: now,
            lastSeen: now,
          },
        });

    if (existing) {
      const existingSnapshot = await prisma.jobSnapshot.findUnique({
        where: {
          listingId_contentHash: {
            listingId: listing.id,
            contentHash,
          },
        },
      });
      if (existingSnapshot) {
        summary.unchanged++;
        continue;
      }
    } else {
      summary.newListings++;
    }

    await prisma.jobSnapshot.create({
      data: {
        listingId: listing.id,
        collectedAt: job.collectedAt,
        rawTitle: job.title,
        rawCompany: job.company,
        rawLocation: job.location,
        rawSalary: job.salary,
        description: job.description,
        contentHash,
        rawPayload: job.rawPayload,
      },
    });
    summary.newSnapshots++;
  }

  return summary;
}

export async function importJobListings(raw: unknown): Promise<ImportSummary> {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthorized");

  const jobs = getImportArray(raw);
  const summary = await persistJobs(user.id, jobs);
  revalidateJobRoutes();
  return summary;
}

export async function importAuthorizedSource(input: AuthorizedSourceInput): Promise<ImportSummary> {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthorized");

  const validated = validateAuthorizedSourceInput(input);
  const profile = await prisma.searchProfile.upsert({
    where: {
      userId_source_boardToken: {
        userId: user.id,
        source: validated.source,
        boardToken: validated.boardToken,
      },
    },
    create: {
      userId: user.id,
      source: validated.source,
      boardToken: validated.boardToken,
      company: validated.company,
      filtersJson: JSON.stringify({ location: validated.location ?? null }),
      enabled: false,
    },
    update: {
      company: validated.company,
      filtersJson: JSON.stringify({ location: validated.location ?? null }),
    },
  });

  const searchRun = await prisma.searchRun.create({
    data: {
      userId: user.id,
      searchProfileId: profile.id,
      source: validated.source,
      triggeredBy: "MANUAL_PUBLIC_FEED",
      queryJson: JSON.stringify(validated),
      status: SearchRunStatus.SUCCESS,
    },
  });

  try {
    const fetched = await fetchAuthorizedSourceJobs(validated);
    const summary = await persistJobs(user.id, fetched.jobs, fetched.sourceLabel);
    await prisma.searchRun.update({
      where: { id: searchRun.id },
      data: {
        status: SearchRunStatus.SUCCESS,
        received: summary.received,
        valid: summary.valid,
        rejected: summary.rejected,
        newListings: summary.newListings,
        newSnapshots: summary.newSnapshots,
        unchanged: summary.unchanged,
        finishedAt: new Date(),
      },
    });
    revalidateJobRoutes();
    return summary;
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 500) : "Source import failed.";
    await prisma.searchRun.update({
      where: { id: searchRun.id },
      data: { status: SearchRunStatus.FAILED, errorSummary: message, finishedAt: new Date() },
    });
    revalidateJobRoutes();
    throw new Error(message);
  }
}

export async function addManualJob(input: ManualJobInput): Promise<ImportSummary> {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthorized");

  const summary = await persistJobs(user.id, [
    {
      title: input.title,
      company: input.company,
      location: input.location,
      salary: input.salary,
      job_url: input.originalUrl,
      description: input.description,
      scraped_at: new Date().toISOString(),
    },
  ], "Manual entry");
  revalidateJobRoutes();
  return summary;
}

export async function updateJobDecision(
  listingId: string,
  decision: "SAVED" | "SKIPPED"
) {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthorized");

  const listing = await prisma.jobListing.findFirst({
    where: { id: listingId, userId: user.id },
    select: { id: true },
  });
  if (!listing) throw new Error("Job listing not found.");

  await prisma.jobListing.update({
    where: { id: listing.id },
    data: { decision: decision === "SAVED" ? JobDecision.SAVED : JobDecision.SKIPPED },
  });
  revalidateJobRoutes();
}

export async function saveJobNote(listingId: string, note: string) {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthorized");
  if (note.length > MAX_JOB_NOTE_LENGTH) {
    throw new Error(`Notes must be ${MAX_JOB_NOTE_LENGTH} characters or fewer.`);
  }

  const listing = await prisma.jobListing.findFirst({
    where: { id: listingId, userId: user.id },
    select: { id: true },
  });
  if (!listing) throw new Error("Job listing not found.");

  await prisma.jobListing.update({
    where: { id: listing.id },
    data: { note: note.trim() || null },
  });
  revalidateJobRoutes();
}

export async function addJobToApplicationTracker(listingId: string): Promise<{ applicationId: string; created: boolean }> {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthorized");

  const listing = await prisma.jobListing.findFirst({
    where: { id: listingId, userId: user.id },
    include: { linkedApplication: true },
  });
  if (!listing) throw new Error("Job listing not found.");

  if (listing.linkedApplication) {
    await prisma.jobListing.update({
      where: { id: listing.id },
      data: { decision: JobDecision.APPLIED },
    });
    revalidateJobRoutes();
    return { applicationId: listing.linkedApplication.id, created: false };
  }

  const existingApplication = await prisma.application.findFirst({
    where: {
      userId: user.id,
      companyNormalized: listing.companyNormalized,
      roleNormalized: listing.roleNormalized,
    },
    select: { id: true },
  });

  const application =
    existingApplication ??
    (await prisma.application.create({
      data: {
        userId: user.id,
        company: listing.company,
        companyNormalized: listing.companyNormalized,
        role: listing.title,
        roleNormalized: listing.roleNormalized,
        status: "APPLIED",
        statusIsManual: true,
        appliedDate: new Date(),
      },
      select: { id: true },
    }));

  await prisma.jobListing.update({
    where: { id: listing.id },
    data: {
      decision: JobDecision.APPLIED,
      linkedApplicationId: application.id,
    },
  });
  revalidateJobRoutes();

  return { applicationId: application.id, created: !existingApplication };
}
