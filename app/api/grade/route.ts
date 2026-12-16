import { NextRequest, NextResponse } from "next/server";
import { getClient, generateContentWithRetry } from "../../../lib/ai";
import { requireAuth } from "../../../lib/auth-server";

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
    if (!(await requireAuth(req))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { items } = (await req.json()) as { items: GradeItem[] };
    if (!items?.length) return NextResponse.json({ results: [] });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "GEMINI_API_KEY is not set" }, { status: 500 });
    }

    const client = getClient();

    const response = await generateContentWithRetry(client, {
      contents: [{ role: "user", parts: [{ text: JSON.stringify(items) }] }],
      config: {
        systemInstruction: `Grade each short-answer response for conceptual correctness against the expected answer (don't require exact wording). Respond with ONLY valid JSON (no markdown fences): {"results":[{"id":"","correct":true|false,"feedback":"one short sentence"}]}`,
        responseMimeType: "application/json",
        maxOutputTokens: 1500,
      },
    });

    const text = response.text;
    if (!text) throw new Error("AI returned no text content");
    const cleaned = text.trim().replace(/^```(json)?/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleaned);
    return NextResponse.json(parsed);
  } catch (err) {
    console.error("grade error", err);
    const message = err instanceof Error ? err.message : "Grading failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
