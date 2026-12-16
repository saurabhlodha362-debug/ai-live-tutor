import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

export const runtime = "nodejs";
export const maxDuration = 30;

interface GradeItem {
  id: string;
  question: string;
  correctAnswer: string;
  userAnswer: string;
}

export async function POST(req: NextRequest) {
  try {
    const { items } = (await req.json()) as { items: GradeItem[] };
    if (!items?.length) return NextResponse.json({ results: [] });

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "ANTHROPIC_API_KEY is not set" }, { status: 500 });
    }

    const client = new Anthropic({ apiKey });
    const model = process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-20241022";

    const response = await client.messages.create({
      model,
      max_tokens: 1500,
      system: `Grade each short-answer response for conceptual correctness against the expected answer (don't require exact wording). Respond with ONLY valid JSON (no markdown fences): {"results":[{"id":"","correct":true|false,"feedback":"one short sentence"}]}`,
      messages: [{ role: "user", content: JSON.stringify(items) }],
    });

    const textBlock = response.content.find((b) => b.type === "text");
    if (!textBlock || textBlock.type !== "text") throw new Error("AI returned no text content");
    const cleaned = textBlock.text.trim().replace(/^```(json)?/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleaned);
    return NextResponse.json(parsed);
  } catch (err) {
    console.error("grade error", err);
    const message = err instanceof Error ? err.message : "Grading failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
