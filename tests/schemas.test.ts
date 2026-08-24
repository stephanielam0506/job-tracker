import { describe, it, expect } from "vitest";
import {
  ClassificationResultSchema,
  ExtractionResultSchema,
  CompanySnapshotSchema,
  InterviewPrepSchema,
  BehavioralQuestionsSchema,
} from "@/lib/llm/schemas";
import { parseClassificationResponse } from "@/lib/llm/classify";

describe("ClassificationResultSchema", () => {
  it("accepts valid classification output", () => {
    const valid = {
      results: [
        { id: "msg001", isJobRelated: true, emailType: "applied" },
        { id: "msg002", isJobRelated: false, emailType: "other" },
      ],
    };
    expect(ClassificationResultSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects invalid emailType", () => {
    const invalid = {
      results: [{ id: "msg001", isJobRelated: true, emailType: "invalid_type" }],
    };
    expect(ClassificationResultSchema.safeParse(invalid).success).toBe(false);
  });

  it("rejects missing fields", () => {
    const invalid = { results: [{ id: "msg001" }] };
    expect(ClassificationResultSchema.safeParse(invalid).success).toBe(false);
  });
});

describe("parseClassificationResponse", () => {
  it("returns results in the requested ID order", () => {
    const text = JSON.stringify({
      results: [
        { id: "msg002", isJobRelated: false, emailType: "other" },
        { id: "msg001", isJobRelated: true, emailType: "applied" },
      ],
    });

    expect(parseClassificationResponse(text, ["msg001", "msg002"])).toEqual([
      { id: "msg001", isJobRelated: true, emailType: "applied" },
      { id: "msg002", isJobRelated: false, emailType: "other" },
    ]);
  });

  it("rejects missing, duplicate, or invented IDs", () => {
    const text = JSON.stringify({
      results: [
        { id: "msg001", isJobRelated: true, emailType: "applied" },
        { id: "invented", isJobRelated: false, emailType: "other" },
      ],
    });

    expect(() =>
      parseClassificationResponse(text, ["msg001", "msg002"])
    ).toThrow("did not match");
  });

  it("does not turn malformed output into false classifications", () => {
    expect(() => parseClassificationResponse("not json", ["msg001"])).toThrow(
      "no JSON"
    );
  });
});

describe("ExtractionResultSchema", () => {
  it("accepts valid extraction with nullable fields", () => {
    const valid = {
      company: "Amazon",
      role: null,
      emailType: "applied",
      eventDate: null,
      confidence: "high",
    };
    expect(ExtractionResultSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts full extraction", () => {
    const valid = {
      company: "Google",
      role: "Software Engineer Intern",
      emailType: "interview",
      eventDate: "2025-02-15",
      confidence: "medium",
    };
    expect(ExtractionResultSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects missing company", () => {
    const invalid = {
      role: "SDE",
      emailType: "applied",
      eventDate: null,
      confidence: "high",
    };
    expect(ExtractionResultSchema.safeParse(invalid).success).toBe(false);
  });
});

describe("CompanySnapshotSchema", () => {
  it("accepts valid snapshot", () => {
    const valid = {
      culture: "Innovation-focused engineering culture",
      values: ["Customer Obsession", "Ownership", "Bias for Action"],
      engineeringFocus: "Distributed systems and cloud computing",
      interviewThemes: ["System design", "Leadership principles"],
    };
    expect(CompanySnapshotSchema.safeParse(valid).success).toBe(true);
  });
});

describe("InterviewPrepSchema", () => {
  it("accepts valid interview prep", () => {
    const valid = {
      processOverview: "Amazon uses a structured interview process.",
      stages: [
        { name: "Online Assessment", description: "Coding problems on HackerRank" },
        { name: "Phone Screen", description: "45-min technical interview" },
      ],
      checklist: ["Review data structures", "Prepare STAR stories"],
    };
    expect(InterviewPrepSchema.safeParse(valid).success).toBe(true);
  });
});

describe("BehavioralQuestionsSchema", () => {
  it("accepts valid questions list", () => {
    const valid = {
      questions: [
        {
          question: "Tell me about a time you showed ownership.",
          rationale: "Amazon values ownership as a core leadership principle.",
        },
      ],
    };
    expect(BehavioralQuestionsSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects questions without rationale", () => {
    const invalid = {
      questions: [{ question: "Tell me about yourself" }],
    };
    expect(BehavioralQuestionsSchema.safeParse(invalid).success).toBe(false);
  });
});
