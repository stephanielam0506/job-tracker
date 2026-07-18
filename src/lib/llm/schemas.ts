import { z } from "zod";

export const EMAIL_TYPE_ENUM = z.enum([
  "applied",
  "recruiter_outreach",
  "interview",
  "oa",
  "rejection",
  "offer",
  "other",
]);

export const ClassificationResultSchema = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      isJobRelated: z.boolean(),
      emailType: EMAIL_TYPE_ENUM,
    })
  ),
});

export type ClassificationResult = z.infer<typeof ClassificationResultSchema>;

export const ExtractionResultSchema = z.object({
  company: z.string(),
  role: z.string().nullable(),
  emailType: EMAIL_TYPE_ENUM,
  eventDate: z.string().nullable(),
  confidence: z.enum(["high", "medium", "low"]),
});

export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

export const CompanySnapshotSchema = z.object({
  culture: z.string(),
  values: z.array(z.string()),
  engineeringFocus: z.string(),
  interviewThemes: z.array(z.string()),
});

export type CompanySnapshot = z.infer<typeof CompanySnapshotSchema>;

export const InterviewPrepSchema = z.object({
  processOverview: z.string(),
  stages: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
    })
  ),
  checklist: z.array(z.string()),
});

export type InterviewPrep = z.infer<typeof InterviewPrepSchema>;

export const BehavioralQuestionsSchema = z.object({
  questions: z.array(
    z.object({
      question: z.string(),
      rationale: z.string(),
    })
  ),
});

export type BehavioralQuestions = z.infer<typeof BehavioralQuestionsSchema>;
