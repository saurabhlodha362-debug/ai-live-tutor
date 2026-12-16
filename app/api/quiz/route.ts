import { NextRequest, NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import { generateQuiz } from "@/lib/ai";
import { Subtopic, QuizQuestion } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const { subtopics } = (await req.json()) as { subtopics: Subtopic[] };
    if (!subtopics?.length) {
      return NextResponse.json({ error: "No sub-topics provided" }, { status: 400 });
    }

    const raw = await generateQuiz(subtopics);
    const questions: QuizQuestion[] = raw.questions.map((q) => ({
      id: uuid(),
      subtopicId: String(q.subtopicId),
      type: q.type as "mcq" | "short",
      question: String(q.question),
      options: Array.isArray(q.options) ? (q.options as string[]) : undefined,
      correctAnswer: String(q.correctAnswer),
    }));

    return NextResponse.json({ questions });
  } catch (err) {
    console.error("quiz generation error", err);
    const message = err instanceof Error ? err.message : "Quiz generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
