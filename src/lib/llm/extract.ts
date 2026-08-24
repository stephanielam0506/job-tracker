import { getLlmClient, EXTRACT_MODEL, extractJson } from "./llm";
import { ExtractionResultSchema } from "./schemas";
import type { ExtractionResult } from "./schemas";

const SYSTEM_PROMPT = `Extract structured data from this job-search email sent to a CS student.

Rules:
- "company" is the HIRING EMPLOYER, never the ATS platform (not Greenhouse, Lever, Workday, iCIMS, SmartRecruiters, Ashby, BambooHR, Taleo). If the email is from an ATS, look for the employer name in the subject/body.
- "role" is the job title/position. If not explicitly stated, return null.
- "emailType" classifies what this email is about.
- "eventDate" is any date referenced in the email (interview date, assessment deadline, etc.) in ISO format (YYYY-MM-DD). If no specific date is mentioned, return null.
- "confidence": "high" if company and role are clearly stated, "medium" if you had to infer the company from context, "low" if uncertain.

Return a single JSON object matching the schema exactly.`;

const EXTRACT_CONCURRENCY = 3;

export async function extractEmails(
  emails: { id: string; from: string; subject: string; bodyText: string }[]
): Promise<Map<string, ExtractionResult>> {
  const results = new Map<string, ExtractionResult>();

  for (let i = 0; i < emails.length; i += EXTRACT_CONCURRENCY) {
    const batch = emails.slice(i, i + EXTRACT_CONCURRENCY);
    const batchResults = await Promise.allSettled(
      batch.map((email) => extractSingle(email))
    );

    for (let j = 0; j < batch.length; j++) {
      const result = batchResults[j];
      if (result.status === "fulfilled" && result.value) {
        results.set(batch[j].id, result.value);
      }
    }
  }

  return results;
}

async function extractSingle(email: {
  id: string;
  from: string;
  subject: string;
  bodyText: string;
}): Promise<ExtractionResult | null> {
  const userContent = `From: ${email.from}\nSubject: ${email.subject}\n\n${email.bodyText.slice(0, 6000)}`;

  try {
    const response = await getLlmClient().chat.completions.create({
      model: EXTRACT_MODEL,
      max_tokens: 1500,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    });

    const text = response.choices[0]?.message?.content ?? "";
    const json = extractJson(text);
    if (!json) return null;

    const parsed = ExtractionResultSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch (error) {
    console.error(`Extraction failed for email ${email.id}:`, error);
    return null;
  }
}
