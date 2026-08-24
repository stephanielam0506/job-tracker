import { createHash } from "node:crypto";

export const MAX_IMPORTED_JOBS = 250;
export const MAX_JOB_TITLE_LENGTH = 240;
export const MAX_COMPANY_LENGTH = 240;
export const MAX_LOCATION_LENGTH = 240;
export const MAX_SALARY_LENGTH = 240;
export const MAX_DESCRIPTION_LENGTH = 20_000;
export const MAX_JOB_NOTE_LENGTH = 1_000;

export interface ImportedJobInput {
  source: string;
  sourceKey: string;
  jobId: string | null;
  title: string;
  company: string;
  location: string | null;
  salary: string | null;
  jobUrl: string;
  collectedAt: Date;
  description: string | null;
  rawPayload: string;
}

export interface ImportValidationResult {
  job: ImportedJobInput | null;
  error: string | null;
}

function asRequiredText(value: unknown, fieldName: string, maxLength: number): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${fieldName} is required.`);
  }

  const normalized = value.trim();
  if (normalized.length > maxLength) {
    throw new Error(`${fieldName} must be ${maxLength} characters or fewer.`);
  }
  return normalized;
}

function asOptionalText(value: unknown, fieldName: string, maxLength: number): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new Error(`${fieldName} must be text.`);

  const normalized = value.trim();
  if (!normalized) return null;
  if (normalized.length > maxLength) {
    throw new Error(`${fieldName} must be ${maxLength} characters or fewer.`);
  }
  return normalized;
}

function asHttpUrl(value: unknown): string {
  const url = asRequiredText(value, "Original job URL", 2_000);
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error();
    }
    return parsed.toString();
  } catch {
    throw new Error("Original job URL must be a valid HTTP or HTTPS URL.");
  }
}

function asDate(value: unknown): Date {
  if (typeof value !== "string" || !value.trim()) return new Date();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function buildSourceKey(jobId: string | null, jobUrl: string): string {
  return jobId?.trim() || jobUrl;
}

export function buildContentHash(job: Pick<ImportedJobInput, "title" | "company" | "location" | "salary" | "jobUrl" | "description">): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        title: job.title,
        company: job.company,
        location: job.location,
        salary: job.salary,
        jobUrl: job.jobUrl,
        description: job.description,
      })
    )
    .digest("hex");
}

export function validateImportedJob(
  raw: unknown,
  source = "JobsDB user import"
): ImportValidationResult {
  try {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error("Each job must be an object.");
    }

    const record = raw as Record<string, unknown>;
    const title = asRequiredText(record.title, "Title", MAX_JOB_TITLE_LENGTH);
    const company = asRequiredText(record.company, "Company", MAX_COMPANY_LENGTH);
    const jobUrl = asHttpUrl(record.job_url ?? record.jobUrl ?? record.originalUrl);
    const jobId = asOptionalText(record.job_id ?? record.jobId, "Job ID", 240);
    const location = asOptionalText(record.location, "Location", MAX_LOCATION_LENGTH);
    const salary = asOptionalText(record.salary, "Salary", MAX_SALARY_LENGTH);
    const description = asOptionalText(
      record.description,
      "Description",
      MAX_DESCRIPTION_LENGTH
    );

    return {
      job: {
        source,
        sourceKey: buildSourceKey(jobId, jobUrl),
        jobId,
        title,
        company,
        location,
        salary,
        jobUrl,
        collectedAt: asDate(record.scraped_at ?? record.collectedAt),
        description,
        rawPayload: JSON.stringify(record),
      },
      error: null,
    };
  } catch (error) {
    return {
      job: null,
      error: error instanceof Error ? error.message : "Invalid job record.",
    };
  }
}

export function getImportArray(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object" && Array.isArray((raw as { jobs?: unknown }).jobs)) {
    return (raw as { jobs: unknown[] }).jobs;
  }
  throw new Error("Import file must be a JSON array or an object with a jobs array.");
}
