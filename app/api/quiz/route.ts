import { NextRequest, NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import { generateQuiz } from "@/lib/ai";
import { requireAuth } from "@/lib/auth-server";
import { Language, Subtopic, QuizQuestion } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    if (!(await requireAuth(req))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { subtopics, language } = (await req.json()) as {
      subtopics: Subtopic[];
      language?: Language;
    };
    if (!subtopics?.length) {
      return NextResponse.json({ error: "No sub-topics provided" }, { status: 400 });
    }

    const raw = await generateQuiz(subtopics, language ?? "en");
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
