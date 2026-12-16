/**
 * Free, zero-config TTS using the browser's Web Speech API.
 * Swap in ElevenLabs later via /api/tts (see README) without changing callers —
 * just replace the body of `speak` with an <audio> element fed by that route.
 */

export interface SpeakHandle {
  cancel: () => void;
}

export function speak(
  text: string,
  opts: {
    onBoundary?: (fractionComplete: number) => void;
    onStart?: () => void;
    onEnd?: () => void;
    rate?: number;
    language?: "en" | "hi";
  } = {}
): SpeakHandle {
  if (
    typeof window === "undefined" ||
    !window.speechSynthesis ||
    typeof window.SpeechSynthesisUtterance === "undefined"
  ) {
    // SSR / unsupported browser — resolve immediately
    opts.onEnd?.();
    return { cancel: () => {} };
  }

  const synth = window.speechSynthesis;
  synth.cancel(); // stop anything currently queued

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = opts.rate ?? 0.98;
  utterance.pitch = 1;

  const voices = synth.getVoices();
  if (opts.language === "hi") {
    utterance.lang = "hi-IN";
    const hindiVoice =
      voices.find((v) => /hi-IN/i.test(v.lang)) ||
      voices.find((v) => /hi[-_]/i.test(v.lang));
    if (hindiVoice) utterance.voice = hindiVoice;
    // If no Hindi voice is installed, the browser will still attempt hi-IN
    // with its default voice rather than silently falling back to English.
  } else {
    const preferred = voices.find((v) => /en-US|en-GB/.test(v.lang) && /female|Samantha|Google US English/i.test(v.name));
    if (preferred) utterance.voice = preferred;
  }

  utterance.onstart = () => opts.onStart?.();
  utterance.onboundary = (e) => {
    const frac = Math.min(1, e.charIndex / Math.max(1, text.length));
    opts.onBoundary?.(frac);
  };
  utterance.onend = () => {
    opts.onBoundary?.(1);
    opts.onEnd?.();
  };
  utterance.onerror = () => opts.onEnd?.();

  synth.speak(utterance);

  return {
    cancel: () => synth.cancel(),
  };
}

export function pauseSpeech() {
  if (typeof window !== "undefined") window.speechSynthesis.pause();
}

export function resumeSpeech() {
  if (typeof window !== "undefined") window.speechSynthesis.resume();
}

export function stopSpeech() {
  if (typeof window !== "undefined") window.speechSynthesis.cancel();
}
