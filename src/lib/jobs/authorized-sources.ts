import { MAX_IMPORTED_JOBS } from "@/lib/jobs/import";

export const AUTHORIZED_SOURCE_VALUES = ["GREENHOUSE", "LEVER"] as const;
export type AuthorizedSource = (typeof AUTHORIZED_SOURCE_VALUES)[number];

export interface AuthorizedSourceInput {
  source: AuthorizedSource;
  boardToken: string;
  company: string;
  location?: string;
}

export interface AuthorizedSourceFetchResult {
  sourceLabel: string;
  endpoint: string;
  jobs: Record<string, unknown>[];
}

const TOKEN_PATTERN = /^[a-zA-Z0-9_-]{1,100}$/;
const MAX_FETCH_BYTES = 4 * 1024 * 1024;

export function validateAuthorizedSourceInput(input: AuthorizedSourceInput) {
  const boardToken = input.boardToken.trim();
  const company = input.company.trim();
  const location = input.location?.trim() || undefined;

  if (!AUTHORIZED_SOURCE_VALUES.includes(input.source)) throw new Error("Choose a supported job source.");
  if (!TOKEN_PATTERN.test(boardToken)) {
    throw new Error("Board token or site name may contain only letters, numbers, hyphens, and underscores.");
  }
  if (!company || company.length > 240) throw new Error("Company name is required and must be 240 characters or fewer.");
  if (location && location.length > 120) throw new Error("Location filter must be 120 characters or fewer.");

  return { source: input.source, boardToken, company, location };
}

export async function fetchAuthorizedSourceJobs(input: AuthorizedSourceInput): Promise<AuthorizedSourceFetchResult> {
  const validated = validateAuthorizedSourceInput(input);
  return validated.source === "GREENHOUSE"
    ? fetchGreenhouseJobs(validated)
    : fetchLeverJobs(validated);
}

async function fetchGreenhouseJobs(input: ReturnType<typeof validateAuthorizedSourceInput>): Promise<AuthorizedSourceFetchResult> {
  const endpoint = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(input.boardToken)}/jobs?content=true`;
  const payload = await fetchJson(endpoint);
  const rawJobs = Array.isArray(payload) ? payload : Array.isArray((payload as { jobs?: unknown }).jobs) ? (payload as { jobs: unknown[] }).jobs : [];

  const jobs = rawJobs.slice(0, MAX_IMPORTED_JOBS).flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];
    const job = raw as Record<string, unknown>;
    const title = typeof job.title === "string" ? job.title : "";
    const url = typeof job.absolute_url === "string" ? job.absolute_url : "";
    if (!title || !url) return [];
    const locationObject = job.location as { name?: unknown } | undefined;
    const location = typeof locationObject?.name === "string" ? locationObject.name : "";
    if (!matchesLocation(location, input.location)) return [];

    return [{
      job_id: typeof job.id === "number" || typeof job.id === "string" ? String(job.id) : undefined,
      title,
      company: input.company,
      location,
      job_url: url,
      description: toPlainText(typeof job.content === "string" ? job.content : ""),
      scraped_at: typeof job.updated_at === "string" ? job.updated_at : new Date().toISOString(),
      source_metadata: { boardToken: input.boardToken, provider: "Greenhouse Job Board API" },
    }];
  });

  return { sourceLabel: "Greenhouse public board", endpoint, jobs };
}

async function fetchLeverJobs(input: ReturnType<typeof validateAuthorizedSourceInput>): Promise<AuthorizedSourceFetchResult> {
  const endpoint = `https://api.lever.co/v0/postings/${encodeURIComponent(input.boardToken)}?mode=json&limit=${MAX_IMPORTED_JOBS}`;
  const payload = await fetchJson(endpoint);
  const rawJobs = Array.isArray(payload) ? payload : Array.isArray((payload as { data?: unknown }).data) ? (payload as { data: unknown[] }).data : [];

  const jobs = rawJobs.slice(0, MAX_IMPORTED_JOBS).flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];
    const job = raw as Record<string, unknown>;
    const categories = job.categories as { location?: unknown } | undefined;
    const location = typeof categories?.location === "string" ? categories.location : "";
    const title = typeof job.text === "string" ? job.text : "";
    const jobUrl = typeof job.hostedUrl === "string" ? job.hostedUrl : typeof job.applyUrl === "string" ? job.applyUrl : "";
    if (!title || !jobUrl || !matchesLocation(location, input.location)) return [];

    const salary = typeof job.salaryDescriptionPlain === "string" ? job.salaryDescriptionPlain : null;
    return [{
      job_id: typeof job.id === "string" ? job.id : undefined,
      title,
      company: input.company,
      location,
      salary,
      job_url: jobUrl,
      description: typeof job.descriptionPlain === "string" ? job.descriptionPlain : "",
      scraped_at: new Date().toISOString(),
      source_metadata: { boardToken: input.boardToken, provider: "Lever Postings API", applyUrl: job.applyUrl },
    }];
  });

  return { sourceLabel: "Lever public postings", endpoint, jobs };
}

async function fetchJson(endpoint: string): Promise<unknown> {
  const response = await fetch(endpoint, {
    headers: { Accept: "application/json", "User-Agent": "JobTracker/1.0 (source-compliant public-feed importer)" },
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Source request failed (${response.status}). Check the public board token or site name.`);

  const contentLength = Number(response.headers.get("content-length") || 0);
  if (contentLength > MAX_FETCH_BYTES) throw new Error("Source response is too large to import safely.");
  const text = await response.text();
  if (text.length > MAX_FETCH_BYTES) throw new Error("Source response is too large to import safely.");
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Source did not return valid JSON.");
  }
}

function matchesLocation(jobLocation: string, filter?: string): boolean {
  return !filter || jobLocation.toLocaleLowerCase().includes(filter.toLocaleLowerCase());
}

export function toPlainText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}
