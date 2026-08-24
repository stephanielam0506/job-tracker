import OpenAI from "openai";

const globalForOpenAI = globalThis as unknown as { openai?: OpenAI };

export function getLlmClient(): OpenAI {
  if (globalForOpenAI.openai) return globalForOpenAI.openai;

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    throw new Error(
      "DEEPSEEK_API_KEY is not configured. Add it to .env.local and restart the dev server."
    );
  }

  const client = new OpenAI({
    apiKey,
    baseURL: "https://api.deepseek.com/v1",
    timeout: 30_000,
    maxRetries: 1,
  });

  if (process.env.NODE_ENV !== "production") globalForOpenAI.openai = client;
  return client;
}

export const CLASSIFY_MODEL = "deepseek-chat";
export const EXTRACT_MODEL = "deepseek-chat";
export const PREP_MODEL = "deepseek-chat";

/** Strip markdown code fences and extract the first JSON object from an LLM response. */
export function extractJson(text: string): string | null {
  // Remove ```json / ``` fences
  const stripped = text
    .replace(/^```(?:json)?\s*\n?/gm, "")
    .replace(/\n?```\s*$/gm, "")
    .trim();

  const match = stripped.match(/\{[\s\S]*\}/);
  return match ? match[0] : null;
}
