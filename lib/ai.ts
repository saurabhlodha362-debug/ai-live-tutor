import { GoogleGenAI } from "@google/genai";
import { Subtopic, DiagramStep } from "./types";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

// Fallback chain: if the primary model is overloaded (503), rate-limited (429),
// or has been deprecated/retired for this project (404), automatically move to
// the next model instead of failing the request. Only models confirmed present
// in this project's v1 ListModels response (with generateContent support) are
// used here, since Gemini frequently retires older aliases.
const FALLBACK_MODELS = [
  MODEL,
  "gemini-2.5-pro",
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
].filter((m, i, arr) => arr.indexOf(m) === i);

export function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add it to .env.local to enable AI generation."
    );
  }
  return new GoogleGenAI({ apiKey });
}

// Errors worth retrying on the SAME model with backoff (transient/server-side).
function isRetryableSameModel(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("overloaded") ||
    msg.includes("high demand")
  );
}

// Errors that are truly fatal — no point trying other models either
// (e.g. bad/missing API key, permission denied).
function isFatal(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("API_KEY_INVALID") ||
    msg.includes("UNAUTHENTICATED") ||
    msg.includes("PERMISSION_DENIED") ||
    msg.includes("401") ||
    msg.includes("403")
  );
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Calls Gemini's generateContent with automatic retries (exponential backoff)
 * on transient errors (503/429), and falls back to the next model in
 * FALLBACK_MODELS for anything else recoverable (e.g. a model being
 * deprecated/404 for this account). Only a truly fatal error (bad API key,
 * auth) aborts immediately. This is what makes "high demand" / retired-model
 * errors self-heal instead of surfacing to the user.
 */
export async function generateContentWithRetry(
  client: GoogleGenAI,
  baseParams: {
    contents: unknown;
    config: Record<string, unknown>;
  }
) {
  let lastError: unknown;
  for (const model of FALLBACK_MODELS) {
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await client.models.generateContent({
          model,
          ...baseParams,
        } as Parameters<typeof client.models.generateContent>[0]);
      } catch (err) {
        lastError = err;
        if (isFatal(err)) throw err;
        if (!isRetryableSameModel(err)) {
          // e.g. model retired/not found (404) — no point retrying this model,
          // move straight to the next one in the fallback chain.
          break;
        }
        if (attempt < maxAttempts) {
          await sleep(500 * 2 ** (attempt - 1)); // 500ms, 1s, 2s
        }
      }
    }
    // either exhausted retries (transient errors) or hit a non-retryable
    // error for this model — either way, fall through and try the next model.
  }
  throw lastError;
}

const SYSTEM_PROMPT = `You are an expert tutor and curriculum designer. Given raw study material (text extracted from a PDF/image/notes, or just a topic name), break it into a sequence of digestible sub-topics suitable for a live, spoken, whiteboard-style lesson.

For EACH sub-topic produce:
- "title": short heading
- "definition": one crisp sentence definition
- "explanation": 3-6 sentences, simple spoken-style explanation a teacher would say out loud
- "diagram_steps": an ordered list of simple whiteboard drawing instructions that visually build up as the explanation is spoken. Each step is one of:
  { "type": "box", "id": "a", "text": "CPU", "x": 100, "y": 120 }
  { "type": "circle", "id": "b", "text": "Memory", "x": 300, "y": 120 }
  { "type": "text", "id": "c", "text": "note", "x": 200, "y": 240 }
  { "type": "arrow", "from": "a", "to": "b" }
  Canvas is 800x450. Keep coordinates inside those bounds with margin. Use 3-6 steps per sub-topic, ids unique within the sub-topic.

Produce 3-6 sub-topics total (fewer for a narrow topic, more for a broad one).

Respond with ONLY valid JSON, no markdown fences, no commentary, in this exact shape:
{"subtopics":[{"title":"","definition":"","explanation":"","diagram_steps":[...]}]}`;

function safeParseJSON(raw: string): unknown {
  // Strip markdown fences if the model added them despite instructions
  const cleaned = raw.trim().replace(/^```(json)?/i, "").replace(/```$/i, "").trim();
  return JSON.parse(cleaned);
}

function textFromResponse(response: { text?: string }): string {
  const text = response.text;
  if (!text) throw new Error("AI returned no text content");
  return text;
}

export async function generateSubtopics(input: {
  text?: string;
  imageBase64?: string;
  mimeType?: string;
}): Promise<Subtopic[]> {
  const client = getClient();

  const parts: Array<Record<string, unknown>> = [];
  if (input.imageBase64 && input.mimeType) {
    parts.push({
      inlineData: {
        mimeType: input.mimeType,
        data: input.imageBase64,
      },
    });
    parts.push({
      text: "Here is the study material as an image. Extract the content and build the sub-topics as instructed.",
    });
  } else {
    parts.push({
      text: `Study material:\n\n${input.text?.slice(0, 15000) || ""}`,
    });
  }

  const response = await generateContentWithRetry(client, {
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction: SYSTEM_PROMPT,
      responseMimeType: "application/json",
      maxOutputTokens: 4096,
    },
  });

  const parsed = safeParseJSON(textFromResponse(response)) as {
    subtopics: Omit<Subtopic, "id">[];
  };

  return parsed.subtopics.map((s, i) => ({
    id: `sub-${i}`,
    title: s.title,
    definition: s.definition,
    explanation: s.explanation,
    diagram_steps: (s.diagram_steps as DiagramStep[]) ?? [],
  }));
}

export async function answerDoubt(input: {
  question: string;
  subtopic: Subtopic;
  fullTopicTitle: string;
}): Promise<string> {
  const client = getClient();
  const response = await generateContentWithRetry(client, {
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Lesson topic: ${input.fullTopicTitle}\nCurrent sub-topic: ${input.subtopic.title}\nSub-topic explanation so far: ${input.subtopic.explanation}\n\nStudent's doubt: ${input.question}`,
          },
        ],
      },
    ],
    config: {
      systemInstruction:
        "You are a friendly, concise tutor. The student is mid-lesson on a sub-topic and has a doubt. Answer in 2-4 short sentences, simple language, directly relevant to the current sub-topic. No markdown.",
      maxOutputTokens: 500,
    },
  });
  try {
    return textFromResponse(response);
  } catch {
    return "I'm not sure — could you rephrase that?";
  }
}

export async function generateQuiz(subtopics: Subtopic[]) {
  const client = getClient();
  const response = await generateContentWithRetry(client, {
    contents: [
      {
        role: "user",
        parts: [
          {
            text: JSON.stringify(
              subtopics.map((s) => ({
                id: s.id,
                title: s.title,
                definition: s.definition,
                explanation: s.explanation,
              }))
            ),
          },
        ],
      },
    ],
    config: {
      systemInstruction: `Generate a quiz from the given sub-topics: 1-2 MCQs and 1 short-answer question per sub-topic. Respond with ONLY valid JSON (no markdown fences) in this shape:
{"questions":[{"subtopicId":"","type":"mcq"|"short","question":"","options":["..."] (mcq only, 4 options),"correctAnswer":""}]}`,
      responseMimeType: "application/json",
      maxOutputTokens: 3000,
    },
  });
  return safeParseJSON(textFromResponse(response)) as {
    questions: Array<Record<string, unknown>>;
  };
}
