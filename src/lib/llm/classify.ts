import { anthropic, CLASSIFY_MODEL } from "./anthropic";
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

Return results for ALL emails in the batch, maintaining the same order.`;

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
    const response = await anthropic.messages.create({
      model: CLASSIFY_MODEL,
      max_tokens: 2000,
      system: [
        {
          type: "text",
          text: SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [{ role: "user", content: userContent }],
    });

    const text =
      response.content[0].type === "text" ? response.content[0].text : "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return batch.map((e) => ({
        id: e.id,
        isJobRelated: false,
        emailType: "other" as const,
      }));
    }

    const parsed = ClassificationResultSchema.safeParse(
      JSON.parse(jsonMatch[0])
    );
    if (!parsed.success) {
      return batch.map((e) => ({
        id: e.id,
        isJobRelated: false,
        emailType: "other" as const,
      }));
    }

    return parsed.data.results;
  } catch (error) {
    console.error("Classification batch failed:", error);
    return batch.map((e) => ({
      id: e.id,
      isJobRelated: false,
      emailType: "other" as const,
    }));
  }
}
