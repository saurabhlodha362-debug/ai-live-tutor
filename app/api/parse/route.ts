import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Extracts raw text from an uploaded file so Stage 3's LLM pipeline has
 * something to work with.
 *  - .pdf  -> pdf-parse
 *  - .txt / .md -> read directly
 *  - images -> no OCR here; returned as base64 for a vision-capable LLM
 *              call in the content-generation route (Stage 3)
 */
export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const typedTopic = formData.get("topic") as string | null;

    if (typedTopic && typedTopic.trim()) {
      return NextResponse.json({
        sourceType: "typed",
        title: typedTopic.trim().slice(0, 80),
        text: typedTopic.trim(),
      });
    }

    if (!file) {
      return NextResponse.json({ error: "No file or topic provided" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const name = file.name || "upload";
    const ext = name.split(".").pop()?.toLowerCase();

    if (ext === "pdf") {
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: buffer });
      const result = await parser.getText();
      return NextResponse.json({
        sourceType: "pdf",
        title: name.replace(/\.pdf$/i, ""),
        text: result.text.slice(0, 20000),
      });
    }

    if (ext === "txt" || ext === "md") {
      return NextResponse.json({
        sourceType: "text",
        title: name.replace(/\.[^.]+$/, ""),
        text: buffer.toString("utf-8").slice(0, 20000),
      });
    }

    if (["png", "jpg", "jpeg", "webp"].includes(ext ?? "")) {
      return NextResponse.json({
        sourceType: "image",
        title: name.replace(/\.[^.]+$/, ""),
        imageBase64: buffer.toString("base64"),
        mimeType: file.type || `image/${ext}`,
      });
    }

    return NextResponse.json({ error: `Unsupported file type: .${ext}` }, { status: 400 });
  } catch (err) {
    console.error("parse error", err);
    return NextResponse.json({ error: "Failed to parse file" }, { status: 500 });
  }
}
