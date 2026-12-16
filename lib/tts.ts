/**
 * TTS: English uses the browser's free Web Speech API. Hindi uses Gemini's
 * TTS model via /api/tts — most devices/browsers don't ship a decent hi-IN
 * voice, so we generate real audio server-side instead.
 */

import { getAuthHeader } from "./firebase";

export interface SpeakHandle {
  cancel: () => void;
}

let currentAudio: HTMLAudioElement | null = null;

function speakViaApi(
  text: string,
  opts: {
    onBoundary?: (fractionComplete: number) => void;
    onStart?: () => void;
    onEnd?: () => void;
  }
): SpeakHandle {
  const audio = new Audio();
  currentAudio = audio;
  let cancelled = false;

  (async () => {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeader()) },
        body: JSON.stringify({ text }),
      });
      if (!res.ok || cancelled) throw new Error("tts request failed");
      const blob = await res.blob();
      if (cancelled) return;
      audio.src = URL.createObjectURL(blob);
      audio.ontimeupdate = () => {
        if (audio.duration) opts.onBoundary?.(Math.min(1, audio.currentTime / audio.duration));
      };
      audio.onended = () => {
        opts.onBoundary?.(1);
        opts.onEnd?.();
      };
      audio.onerror = () => opts.onEnd?.();
      opts.onStart?.();
      await audio.play();
    } catch {
      if (!cancelled) opts.onEnd?.();
    }
  })();

  return {
    cancel: () => {
      cancelled = true;
      audio.pause();
      if (currentAudio === audio) currentAudio = null;
    },
  };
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
  if (typeof window === "undefined") {
    opts.onEnd?.();
    return { cancel: () => {} };
  }

  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }

  if (opts.language === "hi") {
    return speakViaApi(text, opts);
  }

  if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance === "undefined") {
    opts.onEnd?.();
    return { cancel: () => {} };
  }

  const synth = window.speechSynthesis;
  synth.cancel(); // stop anything currently queued

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = opts.rate ?? 0.98;
  utterance.pitch = 1;

  const voices = synth.getVoices();
  const preferred = voices.find((v) => /en-US|en-GB/.test(v.lang) && /female|Samantha|Google US English/i.test(v.name));
  if (preferred) utterance.voice = preferred;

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
  if (typeof window === "undefined") return;
  if (currentAudio) currentAudio.pause();
  window.speechSynthesis?.pause();
}

export function resumeSpeech() {
  if (typeof window === "undefined") return;
  if (currentAudio) currentAudio.play();
  window.speechSynthesis?.resume();
}

export function stopSpeech() {
  if (typeof window === "undefined") return;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  window.speechSynthesis?.cancel();
}
