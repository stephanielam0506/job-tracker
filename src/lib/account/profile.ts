import path from "node:path";

export const JOB_TYPE_VALUES = [
  "PERMANENT",
  "PART_TIME",
  "CONTRACT",
  "INTERNSHIP",
  "TEMPORARY",
] as const;

export type JobType = (typeof JOB_TYPE_VALUES)[number];

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  PERMANENT: "Permanent",
  PART_TIME: "Part-time",
  CONTRACT: "Contract",
  INTERNSHIP: "Internship",
  TEMPORARY: "Temporary",
};

export const WORK_ARRANGEMENT_VALUES = ["REMOTE", "HYBRID", "ONSITE"] as const;
export type WorkArrangement = (typeof WORK_ARRANGEMENT_VALUES)[number];

export const MAX_PREFERENCE_ITEMS = 12;
export const MAX_PREFERENCE_ITEM_LENGTH = 100;
export const MAX_DISPLAY_NAME_LENGTH = 100;
export const MAX_HEADLINE_LENGTH = 180;
export const MAX_SALARY_LENGTH = 80;
export const MAX_SEARCH_NOTES_LENGTH = 2_000;
export const MAX_RESUME_SIZE_BYTES = 8 * 1024 * 1024;
export const ALLOWED_RESUME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
]);

export const RESUME_STORAGE_ROOT = path.join(process.cwd(), ".data", "resumes");

export interface AccountPreferencesInput {
  displayName: string;
  headline: string;
  preferredJobTitles: string[];
  preferredLocations: string[];
  preferredJobTypes: string[];
  workArrangement: string;
  minimumSalary: string;
  searchNotes: string;
  receiveJobAlerts: boolean;
  receiveWeeklyReview: boolean;
}

export function normalizePreferenceList(values: unknown): string[] {
  if (!Array.isArray(values)) throw new Error("Preferences must be a list.");
  const normalized = values
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => value.slice(0, MAX_PREFERENCE_ITEM_LENGTH));
  return [...new Set(normalized)].slice(0, MAX_PREFERENCE_ITEMS);
}

export function parsePreferenceList(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    return normalizePreferenceList(JSON.parse(value));
  } catch {
    return [];
  }
}

function normalizeText(value: unknown, maxLength: number, label: string): string {
  if (typeof value !== "string") throw new Error(`${label} must be text.`);
  return value.trim().slice(0, maxLength);
}

export function validateAccountPreferences(input: AccountPreferencesInput) {
  const preferredJobTypes = normalizePreferenceList(input.preferredJobTypes).filter(
    (value): value is JobType => JOB_TYPE_VALUES.includes(value as JobType)
  );
  const workArrangement = input.workArrangement.trim();

  return {
    displayName: normalizeText(input.displayName, MAX_DISPLAY_NAME_LENGTH, "Display name") || null,
    headline: normalizeText(input.headline, MAX_HEADLINE_LENGTH, "Headline") || null,
    preferredJobTitles: normalizePreferenceList(input.preferredJobTitles),
    preferredLocations: normalizePreferenceList(input.preferredLocations),
    preferredJobTypes,
    workArrangement: WORK_ARRANGEMENT_VALUES.includes(workArrangement as WorkArrangement)
      ? workArrangement
      : null,
    minimumSalary: normalizeText(input.minimumSalary, MAX_SALARY_LENGTH, "Minimum salary") || null,
    searchNotes: normalizeText(input.searchNotes, MAX_SEARCH_NOTES_LENGTH, "Search notes") || null,
    receiveJobAlerts: Boolean(input.receiveJobAlerts),
    receiveWeeklyReview: Boolean(input.receiveWeeklyReview),
  };
}

export function getSafeResumePath(storageKey: string): string {
  const candidate = path.resolve(RESUME_STORAGE_ROOT, storageKey);
  const root = path.resolve(RESUME_STORAGE_ROOT);
  if (!candidate.startsWith(`${root}${path.sep}`)) {
    throw new Error("Invalid resume storage key.");
  }
  return candidate;
}

export function sanitizeFileName(fileName: string): string {
  const baseName = path.basename(fileName).replace(/[^a-zA-Z0-9._ -]/g, "_");
  return baseName.slice(0, 120) || "resume";
}

export function validateResumeFile(file: { name: string; size: number; type: string }) {
  if (!file.name.trim()) throw new Error("Choose a resume file to upload.");
  if (file.size <= 0) throw new Error("Resume files cannot be empty.");
  if (file.size > MAX_RESUME_SIZE_BYTES) throw new Error("Resume files must be 8 MB or smaller.");
  if (!ALLOWED_RESUME_TYPES.has(file.type)) {
    throw new Error("Upload a PDF, DOC, or DOCX resume.");
  }
}
