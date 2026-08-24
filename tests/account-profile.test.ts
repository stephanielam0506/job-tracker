import { describe, expect, it } from "vitest";
import {
  MAX_RESUME_SIZE_BYTES,
  parsePreferenceList,
  validateAccountPreferences,
  validateResumeFile,
} from "@/lib/account/profile";

describe("account preference utilities", () => {
  it("normalizes, deduplicates, and validates the supported preference values", () => {
    const preferences = validateAccountPreferences({
      displayName: "  Stephanie Lam  ",
      headline: "  Aspiring software engineer ",
      preferredJobTitles: ["Software Engineer", "software engineer", "Data Analyst"],
      preferredLocations: ["Hong Kong", " Hong Kong ", "Remote"],
      preferredJobTypes: ["PERMANENT", "PART_TIME", "NOT_A_TYPE"],
      workArrangement: "HYBRID",
      minimumSalary: " HK$25,000 ",
      searchNotes: "  Prioritize early-career roles. ",
      receiveJobAlerts: true,
      receiveWeeklyReview: false,
    });

    expect(preferences).toMatchObject({
      displayName: "Stephanie Lam",
      headline: "Aspiring software engineer",
      preferredJobTitles: ["Software Engineer", "software engineer", "Data Analyst"],
      preferredLocations: ["Hong Kong", "Remote"],
      preferredJobTypes: ["PERMANENT", "PART_TIME"],
      workArrangement: "HYBRID",
      minimumSalary: "HK$25,000",
      searchNotes: "Prioritize early-career roles.",
      receiveJobAlerts: true,
      receiveWeeklyReview: false,
    });
  });

  it("returns an empty list when persisted preference JSON is malformed", () => {
    expect(parsePreferenceList("not json")).toEqual([]);
    expect(parsePreferenceList('["Remote", "Hong Kong"]')).toEqual(["Remote", "Hong Kong"]);
  });
});

describe("resume file validation", () => {
  it("accepts a bounded PDF resume", () => {
    expect(() => validateResumeFile({ name: "resume.pdf", size: 150_000, type: "application/pdf" })).not.toThrow();
  });

  it("rejects unsupported or oversized file uploads", () => {
    expect(() => validateResumeFile({ name: "resume.txt", size: 2_000, type: "text/plain" })).toThrow("PDF, DOC, or DOCX");
    expect(() => validateResumeFile({ name: "resume.pdf", size: MAX_RESUME_SIZE_BYTES + 1, type: "application/pdf" })).toThrow("8 MB");
  });
});
