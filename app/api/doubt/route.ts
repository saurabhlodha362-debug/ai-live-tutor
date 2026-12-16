import { NextRequest, NextResponse } from "next/server";
import { answerDoubt } from "@/lib/ai";
import { Subtopic } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const { question, subtopic, fullTopicTitle } = (await req.json()) as {
      question: string;
      subtopic: Subtopic;
      fullTopicTitle: string;
    };

    if (!question?.trim() || !subtopic) {
      return NextResponse.json({ error: "Missing question or subtopic" }, { status: 400 });
    }

    const answer = await answerDoubt({ question, subtopic, fullTopicTitle });
    return NextResponse.json({ answer });
  } catch (err) {
    console.error("doubt error", err);
    const message = err instanceof Error ? err.message : "Could not answer doubt";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
