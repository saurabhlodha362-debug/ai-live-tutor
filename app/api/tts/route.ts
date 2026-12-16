import { NextRequest, NextResponse } from "next/server";
import { generateSpeech } from "@/lib/ai";
import { requireAuth } from "@/lib/auth-server";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Prepends a standard 44-byte WAV header to raw 16-bit PCM mono audio. */
function pcmToWav(pcm: Buffer, sampleRate: number): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * 2; // 16-bit mono
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

export async function POST(req: NextRequest) {
  try {
    if (!(await requireAuth(req))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { text } = (await req.json()) as { text?: string };
    if (!text?.trim()) {
      return NextResponse.json({ error: "Missing text" }, { status: 400 });
    }

    const { pcm, sampleRate } = await generateSpeech(text.slice(0, 2000));
    const wav = pcmToWav(pcm, sampleRate);
    return new NextResponse(new Uint8Array(wav), {
      headers: { "Content-Type": "audio/wav" },
    });
  } catch (err) {
    console.error("tts error", err);
    const message = err instanceof Error ? err.message : "Could not generate speech";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
