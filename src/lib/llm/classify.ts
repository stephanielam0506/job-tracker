import { getLlmClient, CLASSIFY_MODEL, extractJson } from "./llm";
import { ClassificationResultSchema } from "./schemas";
import type { ClassificationResult } from "./schemas";

const SYSTEM_PROMPT = `You triage a CS student's inbox for job-search emails. For each numbered email, decide if it is about the user's own job applications or recruiting process.

JOB-RELATED (isJobRelated: true):
- Application confirmations ("thank you for applying", "application received")
- Recruiter outreach ("I came across your profile", "would you be interested")
- Interview invitations or scheduling
- Online assessment invitations (HackerRank, CodeSignal, etc.)
- Offer letters
- Rejections ("we will not be moving forward", "after careful consideration")

NOT JOB-RELATED (isJobRelated: false):
- Job alert newsletters or digest emails
- Marketing from job boards (LinkedIn, Indeed, Handshake promotions)
- Company newsletters or blog updates
- Class, club, or school-related emails
- Networking event invitations (unless specifically about an interview)
- Password resets or account notifications from job sites

For emailType, use:
- "applied" - confirmation that an application was submitted
- "recruiter_outreach" - a recruiter reaching out about a potential opportunity
- "interview" - interview scheduling or confirmation
- "oa" - online assessment invitation
- "offer" - job offer
- "rejection" - application was rejected
- "other" - job-related but doesn't fit above categories

Return JSON with exactly this shape and no extra fields:
{"results":[{"id":"the exact input ID","isJobRelated":true,"emailType":"applied"}]}

Return exactly one result for every input email. Copy each input ID exactly. Do not omit,
duplicate, or invent IDs. Maintain the input order.`;

const BATCH_SIZE = 12;

export async function classifyEmails(
  emails: { id: string; from: string; subject: string; snippet: string }[]
): Promise<ClassificationResult["results"]> {
  const results: ClassificationResult["results"] = [];

  for (let i = 0; i < emails.length; i += BATCH_SIZE) {
    const batch = emails.slice(i, i + BATCH_SIZE);
    const batchResults = await classifyBatch(batch);
    results.push(...batchResults);
  }

  return results;
}

async function classifyBatch(
  batch: { id: string; from: string; subject: string; snippet: string }[]
): Promise<ClassificationResult["results"]> {
  const userContent = batch
    .map(
      (email, idx) =>
        `[${idx + 1}] ID: ${email.id}\nFrom: ${email.from}\nSubject: ${email.subject}\nSnippet: ${email.snippet}`
    )
    .join("\n\n");

  try {
    const response = await getLlmClient().chat.completions.create({
      model: CLASSIFY_MODEL,
      max_tokens: 2000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    });

    const text = response.choices[0]?.message?.content ?? "";

    return parseClassificationResponse(text, batch.map((email) => email.id));
  } catch (error) {
    console.error("Classification batch failed:", error);
    throw error;
  }
}

export function parseClassificationResponse(
  text: string,
  expectedIds: string[]
): ClassificationResult["results"] {
  const json = extractJson(text);
  if (!json) throw new Error("DeepSeek returned no JSON classification object");

  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error("DeepSeek returned malformed JSON for email classification");
  }

  const parsed = ClassificationResultSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(
      `DeepSeek classification failed schema validation: ${parsed.error.issues[0]?.message ?? "invalid response"}`
    );
  }

  const resultsById = new Map(
    parsed.data.results.map((result) => [result.id, result])
  );
  const hasDuplicateIds = resultsById.size !== parsed.data.results.length;
  const hasWrongIds =
    parsed.data.results.some((result) => !expectedIds.includes(result.id)) ||
    expectedIds.some((id) => !resultsById.has(id));

  if (
    hasDuplicateIds ||
    hasWrongIds ||
    parsed.data.results.length !== expectedIds.length
  ) {
    throw new Error("DeepSeek classification IDs did not match the requested email batch");
  }

  return expectedIds.map((id) => resultsById.get(id)!);
}
