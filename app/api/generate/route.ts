import { NextRequest, NextResponse } from "next/server";
import { generateSubtopics } from "@/lib/ai";
import { Language } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 90;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { text, imageBase64, mimeType, language } = body as {
      text?: string;
      imageBase64?: string;
      mimeType?: string;
      language?: Language;
    };

    if (!text && !imageBase64) {
      return NextResponse.json({ error: "No text or image provided" }, { status: 400 });
    }

    const subtopics = await generateSubtopics({ text, imageBase64, mimeType, language });
    return NextResponse.json({ subtopics });
  } catch (err) {
    console.error("generate error", err);
    const message = err instanceof Error ? err.message : "Generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
