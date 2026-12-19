import { GoogleGenAI } from "@google/genai";
import { Language, Subtopic, DiagramStep } from "./types";

// Closed vocabulary of icon names — must match ICONS in
// components/tutor/DiagramCanvas.tsx exactly, so the model can only pick
// names we actually know how to render.
const ICON_NAMES = [
  "atom", "brain", "book", "cpu", "database", "globe", "leaf", "sun",
  "droplet", "zap", "users", "user", "branch", "layers", "target", "clock",
  "calculator", "code", "flask", "dna", "heart", "eye", "flame", "cloud",
  "mountain", "tree", "factory", "building", "car", "plane", "rocket",
  "battery", "bulb", "scale", "shield", "key", "lock", "network", "server",
  "chart-up", "chart-down", "pie-chart", "bar-chart", "image", "mic",
  "volume", "wifi", "phone", "laptop", "monitor", "camera", "map-pin",
  "compass", "coins", "bone", "ear", "egg", "seedling", "recycle",
  "thermometer", "wind", "waves", "gauge", "link", "box", "puzzle",
  "filter", "search", "star",
].join(", ");

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

// Fallback chain: if the primary model is overloaded (503), rate-limited (429),
// or has been deprecated/retired for this project (404), automatically move to
// the next model instead of failing the request. Only models confirmed present
// in this project's v1 ListModels response (with generateContent support) are
// used here, since Gemini frequently retires older aliases.
const FALLBACK_MODELS = [
  MODEL,
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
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

function buildSystemPrompt(language: Language): string {
  const languageInstruction =
    language === "hi"
      ? `Write "title", "definition" and "explanation" in simple, natural spoken HINDI using Devanagari script (हिन्दी), the way a friendly Indian teacher explains out loud. Keep internationally-standard technical/scientific terms, names, formulas and numbers in English/Roman where that is how Indian students actually read them (e.g. "न्यूटन का पहला नियम (Newton's First Law)", "CPU", "H2O") — a natural Hinglish mix is fine and expected. Diagram "text" labels (box/circle/icon captions) should be SHORT — 1-3 words — and may stay in English for technical terms or use short Hindi words, whichever reads better on a small label.`
      : `Write "title", "definition" and "explanation" in simple, clear spoken ENGLISH, the way a friendly teacher explains out loud.`;

  return `You are an expert tutor and curriculum designer AND a skilled whiteboard illustrator, specializing right now in Computer Science / Computer Engineering subjects (DSA, OS, DBMS, Computer Networks, OOP, Software Engineering, AI/ML, web/app dev concepts, etc — not spoken/foreign human languages). Given raw study material (text extracted from a PDF/image/notes, or just a topic name), break it into a sequence of digestible sub-topics suitable for a live, spoken, whiteboard-style lesson with REALISTIC, clear diagrams — not just abstract boxes.

${languageInstruction}

For EACH sub-topic produce:
- "title": short heading
- "definition": one crisp sentence definition
- "explanation": 3-6 sentences, simple spoken-style explanation a teacher would say out loud. Always include ONE concrete, memorable, everyday-life example or analogy (something a human brain naturally sticks to — a real scenario, object, or story) that makes the concept hard to forget, not just a dry technical description.
- "diagram_steps": an ordered list of whiteboard drawing instructions that visually build up as the explanation is spoken, like a real teacher sketching a labeled diagram — not a generic flowchart every time. Canvas is 800x450 (x: 0-800, y: 0-450). Use 4-8 steps per sub-topic. Every box/circle/icon needs a unique "id" (used by arrows/lines). Leave at least 90px horizontal and 70px vertical gap between node centers so labels don't overlap.

Pick the step types that best fit what's being taught:
- { "type": "label", "id": "h1", "text": "Short heading", "x": 40, "y": 30, "color": "blue" } — a bold section heading/caption on the canvas (e.g. naming a stage, a column, a category). Use this to title parts of the diagram, like a real whiteboard.
- { "type": "icon", "id": "a", "icon": "<one of the allowed names below>", "text": "short caption", "x": 100, "y": 90, "color": "green" } — a real-world object/concept shown as a recognizable icon with a caption underneath. STRONGLY PREFER this over a plain box whenever the thing being described maps to something concrete (an organ, a device, nature, energy, a person, a process icon, etc). Allowed icon names ONLY: ${ICON_NAMES}. If nothing fits, fall back to "box".
- { "type": "box", "id": "b", "text": "Label (wraps automatically)", "x": 300, "y": 120, "color": "blue" } — a labeled rectangle for a term, step, or component that has no good icon match.
- { "type": "circle", "id": "c", "text": "Label", "x": 500, "y": 120, "color": "purple" } — for a concept node, a central idea, or a cycle stage.
- { "type": "arrow", "from": "a", "to": "b", "color": "blue" } — a directed relationship/flow/cause→effect. Add "dashed": true for a weaker/indirect relationship.
- { "type": "line", "from": "a", "to": "c", "color": "teal" } — a plain (non-directional) connector, e.g. grouping or pairing two things.
- { "type": "text", "id": "n", "text": "a short side note", "x": 200, "y": 400 } — a small annotation, used sparingly.

Colors available for any step: "blue", "green", "orange", "purple", "red", "teal" — vary them meaningfully (e.g. one color per category, or green for "cause" and red for "effect", or a distinct color for each item being compared) instead of leaving everything blue.

Think about the BEST diagram shape for the concept, like a real teacher would draw, e.g.:
- A process/cycle → icons or circles arranged left-to-right or in a loop, connected by arrows, each with a "label" heading above the sequence.
- A comparison (A vs B) → two labeled columns (use "label" for each column header), with matching icons/boxes stacked underneath each.
- A hierarchy/structure (parts of something) → a top icon/box with arrows branching down to labeled child icons/boxes.
- Cause and effect → icon/box for the cause (color "red" or "orange") with an arrow to the effect (color "green"), each clearly labeled.
- A single concept/definition → one central icon or circle with 2-4 labeled satellite boxes around it connected by lines.

Produce 3-6 sub-topics total (fewer for a narrow topic, more for a broad one).

Respond with ONLY valid JSON, no markdown fences, no commentary, in this exact shape:
{"subtopics":[{"title":"","definition":"","explanation":"","diagram_steps":[...]}]}`;
}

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
  language?: Language;
}): Promise<Subtopic[]> {
  const client = getClient();
  const language = input.language ?? "en";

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
      systemInstruction: buildSystemPrompt(language),
      responseMimeType: "application/json",
      maxOutputTokens: 6000,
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
  language?: Language;
}): Promise<{ answer: string; diagram_steps: DiagramStep[] }> {
  const client = getClient();
  const language = input.language ?? "en";
  const languageLine =
    language === "hi"
      ? "Write the answer in simple, natural spoken HINDI (Devanagari script), Hinglish-style — keep technical terms/numbers in English where that's how students actually read them. Diagram \"text\" labels should stay SHORT (1-3 words)."
      : "Write the answer in simple, clear spoken ENGLISH.";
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
      systemInstruction: `You are a friendly, concise tutor. The student is mid-lesson on a sub-topic and has a doubt. ${languageLine}

Respond with ONLY valid JSON (no markdown fences) in this exact shape:
{"answer": "2-4 short spoken sentences directly resolving the doubt, no markdown", "diagram_steps": [...]}

"diagram_steps" is a SMALL whiteboard diagram (2-5 steps) that clears up exactly this doubt — the same step format used for lessons: {"type":"box"|"circle"|"icon"|"arrow"|"line"|"label"|"text", "id":"...", "text":"...", "x":0-800,"y":0-450,"from":"...","to":"...","color":"blue"|"green"|"orange"|"purple"|"red"|"teal","icon":"<name>"|undefined,"dashed":boolean}. Allowed icon names ONLY: ${ICON_NAMES}. Keep it focused and simple — this is a quick clarifying sketch, not a full lesson diagram. If the doubt is purely conceptual with nothing to usefully draw, return an empty array.`,
      responseMimeType: "application/json",
      maxOutputTokens: 1200,
    },
  });
  try {
    const parsed = safeParseJSON(textFromResponse(response)) as {
      answer: string;
      diagram_steps?: DiagramStep[];
    };
    return { answer: parsed.answer, diagram_steps: parsed.diagram_steps ?? [] };
  } catch {
    return { answer: "I'm not sure — could you rephrase that?", diagram_steps: [] };
  }
}

export async function generateQuiz(subtopics: Subtopic[], language: Language = "en") {
  const client = getClient();
  const languageLine =
    language === "hi"
      ? " Write questions/options/answers in simple HINDI (Devanagari), Hinglish-style, keeping technical terms/numbers in English."
      : "";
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
      systemInstruction: `Generate a quiz from the given sub-topics: 1-2 MCQs and 1 short-answer question per sub-topic.${languageLine} Respond with ONLY valid JSON (no markdown fences) in this shape:
{"questions":[{"subtopicId":"","type":"mcq"|"short","question":"","options":["..."] (mcq only, 4 options),"correctAnswer":""}]}`,
      responseMimeType: "application/json",
      maxOutputTokens: 3000,
    },
  });
  return safeParseJSON(textFromResponse(response)) as {
    questions: Array<Record<string, unknown>>;
  };
}

const TTS_MODEL = "gemini-2.5-flash-preview-tts";

/**
 * Generates speech audio via Gemini's TTS model. This model only exists on
 * the v1beta API (not v1, where the rest of this file's SDK calls default
 * to), so we hit the REST endpoint directly instead of going through
 * @google/genai. Returns raw PCM bytes (16-bit signed LE, mono) + sample
 * rate — caller wraps them into a playable file (see app/api/tts/route.ts).
 */
export async function generateSpeech(
  text: string
): Promise<{ pcm: Buffer; sampleRate: number }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");

  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${TTS_MODEL}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } },
            },
          },
        }),
      }
    );
    const json = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> };
      }>;
      error?: { message?: string };
    };

    if (res.ok) {
      const inline = json.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (!inline?.data) throw new Error("TTS response had no audio data");
      const rateMatch = /rate=(\d+)/.exec(inline.mimeType ?? "");
      return {
        pcm: Buffer.from(inline.data, "base64"),
        sampleRate: rateMatch ? parseInt(rateMatch[1], 10) : 24000,
      };
    }

    lastError = new Error(json.error?.message || `TTS failed (${res.status})`);
    const retryable = res.status === 503 || res.status === 429;
    if (!retryable || attempt === 3) throw lastError;
    await new Promise((r) => setTimeout(r, 500 * 2 ** (attempt - 1)));
  }
  throw lastError;
}
