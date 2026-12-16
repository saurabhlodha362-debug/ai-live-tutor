import Anthropic from "@anthropic-ai/sdk";
import { Subtopic, DiagramStep } from "./types";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-20241022";

function getClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set. Add it to .env.local to enable AI generation."
    );
  }
  return new Anthropic({ apiKey });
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

export async function generateSubtopics(input: {
  text?: string;
  imageBase64?: string;
  mimeType?: string;
}): Promise<Subtopic[]> {
  const client = getClient();

  const userContent: Anthropic.Messages.ContentBlockParam[] = [];
  if (input.imageBase64 && input.mimeType) {
    userContent.push({
      type: "image",
      source: {
        type: "base64",
        media_type: input.mimeType as "image/png" | "image/jpeg" | "image/webp",
        data: input.imageBase64,
      },
    });
    userContent.push({
      type: "text",
      text: "Here is the study material as an image. Extract the content and build the sub-topics as instructed.",
    });
  } else {
    userContent.push({
      type: "text",
      text: `Study material:\n\n${input.text?.slice(0, 15000) || ""}`,
    });
  }

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userContent }],
  });

  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("AI returned no text content");
  }

  const parsed = safeParseJSON(textBlock.text) as { subtopics: Omit<Subtopic, "id">[] };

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
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 500,
    system:
      "You are a friendly, concise tutor. The student is mid-lesson on a sub-topic and has a doubt. Answer in 2-4 short sentences, simple language, directly relevant to the current sub-topic. No markdown.",
    messages: [
      {
        role: "user",
        content: `Lesson topic: ${input.fullTopicTitle}\nCurrent sub-topic: ${input.subtopic.title}\nSub-topic explanation so far: ${input.subtopic.explanation}\n\nStudent's doubt: ${input.question}`,
      },
    ],
  });
  const textBlock = response.content.find((b) => b.type === "text");
  return textBlock && textBlock.type === "text" ? textBlock.text : "I'm not sure — could you rephrase that?";
}

export async function generateQuiz(subtopics: Subtopic[]) {
  const client = getClient();
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 3000,
    system: `Generate a quiz from the given sub-topics: 1-2 MCQs and 1 short-answer question per sub-topic. Respond with ONLY valid JSON (no markdown fences) in this shape:
{"questions":[{"subtopicId":"","type":"mcq"|"short","question":"","options":["..."] (mcq only, 4 options),"correctAnswer":""}]}`,
    messages: [
      {
        role: "user",
        content: JSON.stringify(
          subtopics.map((s) => ({ id: s.id, title: s.title, definition: s.definition, explanation: s.explanation }))
        ),
      },
    ],
  });
  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") throw new Error("AI returned no text content");
  return safeParseJSON(textBlock.text) as { questions: Array<Record<string, unknown>> };
}
