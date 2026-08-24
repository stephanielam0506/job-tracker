import { describe, expect, it } from "vitest";
import {
  buildContentHash,
  buildSourceKey,
  getImportArray,
  validateImportedJob,
} from "@/lib/jobs/import";

describe("imported job validation", () => {
  const validJob = {
    job_id: "123456",
    title: "Junior Data Analyst",
    company: "Example Company",
    location: "Hong Kong",
    salary: "HK$20,000",
    job_url: "https://hk.jobsdb.com/job/123456",
    scraped_at: "2026-08-24T00:00:00.000Z",
    description: "Help turn business data into useful insights.",
  };

  it("accepts the JobsDB-style JSON contract and retains source provenance", () => {
    const result = validateImportedJob(validJob);

    expect(result.error).toBeNull();
    expect(result.job).toMatchObject({
      source: "JobsDB user import",
      sourceKey: "123456",
      title: "Junior Data Analyst",
      company: "Example Company",
      jobUrl: "https://hk.jobsdb.com/job/123456",
    });
    expect(result.job?.collectedAt.toISOString()).toBe("2026-08-24T00:00:00.000Z");
  });

  it("uses the original URL as a stable identity when a source ID is absent", () => {
    expect(buildSourceKey(null, "https://example.com/jobs/one")).toBe(
      "https://example.com/jobs/one"
    );
  });

  it("rejects records without the required title, company, or valid URL", () => {
    expect(validateImportedJob({ ...validJob, title: "" }).error).toContain("Title");
    expect(validateImportedJob({ ...validJob, company: "" }).error).toContain("Company");
    expect(validateImportedJob({ ...validJob, job_url: "not-a-url" }).error).toContain(
      "valid HTTP or HTTPS URL"
    );
  });

  it("accepts the prototype’s array envelope and a jobs object envelope", () => {
    expect(getImportArray([validJob])).toEqual([validJob]);
    expect(getImportArray({ jobs: [validJob] })).toEqual([validJob]);
  });

  it("generates a stable content hash and detects a material description change", () => {
    const first = validateImportedJob(validJob).job;
    const changed = validateImportedJob({
      ...validJob,
      description: "A materially revised job description.",
    }).job;

    expect(first).not.toBeNull();
    expect(changed).not.toBeNull();
    expect(buildContentHash(first!)).not.toBe(buildContentHash(changed!));
    expect(buildContentHash(first!)).toBe(buildContentHash(first!));
  });
});
