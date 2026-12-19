"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Pause, Play, ArrowRight, MessageCircle, Send, ClipboardCheck, CornerDownLeft } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Waveform } from "@/components/tutor/Waveform";
import { DiagramCanvas } from "@/components/tutor/DiagramCanvas";
import { DefinitionCard } from "@/components/tutor/DefinitionCard";
import { ProgressBar } from "@/components/tutor/ProgressBar";
import { speak, pauseSpeech, resumeSpeech, stopSpeech } from "@/lib/tts";
import { topicStore } from "@/lib/storage";
import { getAuthHeader } from "@/lib/firebase";
import { Topic, DiagramStep } from "@/lib/types";

export function TutorSession({
  topic: initialTopic,
  initialSubtopicId,
}: {
  topic: Topic;
  initialSubtopicId?: string;
}) {
  const [topic, setTopic] = useState(initialTopic);
  const startIndex = initialSubtopicId
    ? Math.max(0, initialTopic.subtopics.findIndex((s) => s.id === initialSubtopicId))
    : 0;
  const [subIndex, setSubIndex] = useState(startIndex);
  const [revealCount, setRevealCount] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [doubt, setDoubt] = useState("");
  const [doubtAnswer, setDoubtAnswer] = useState<string | null>(null);
  const [doubtDiagram, setDoubtDiagram] = useState<DiagramStep[]>([]);
  const [askingDoubt, setAskingDoubt] = useState(false);
  const [resumeKey, setResumeKey] = useState(0);
  // Lesson is considered paused for a doubt whenever an answer (or its
  // loading state) is on screen — the explanation speech was stopped to
  // ask it, and only "Continue lesson" below picks it back up.
  const doubtOpen = askingDoubt || doubtAnswer !== null;

  const subtopics = topic.subtopics;
  const current = subtopics[subIndex];
  const isLast = subIndex === subtopics.length - 1;
  const progress = Math.round(((subIndex + (revealCount >= (current?.diagram_steps.length || 1) ? 1 : 0)) / subtopics.length) * 100);

  // Note: this effect is scoped to [subIndex, topic.id] below, so it only
  // (re)runs when the lesson actually moves to a different sub-topic — React
  // 18 Strict Mode's dev-only double-invoke still cleans up and reruns it
  // once harmlessly (no ref-based "already started" guard to fight with it).
  useEffect(() => {
    if (!current) return;
    setRevealCount(0);
    setDoubtAnswer(null);

    const steps = current.diagram_steps.length || 1;
    // Fallback timer: not every browser/voice fires speechSynthesis
    // boundary events reliably, so estimate reveal timing from word count
    // (~2.5 words/sec at our speaking rate) and drive the diagram from
    // that. Real onBoundary events (when they fire) only ever push the
    // reveal forward, never back — the two sources just converge.
    const wordCount = current.explanation.split(/\s+/).length;
    const estimatedMs = Math.max(1500, (wordCount / 2.5) * 1000);
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 1; i <= steps; i++) {
      timers.push(
        setTimeout(() => {
          setRevealCount((prev) => Math.max(prev, i));
        }, (i / steps) * estimatedMs)
      );
    }

    const handle = speak(current.explanation, {
      onStart: () => setSpeaking(true),
      onBoundary: (frac) => {
        setRevealCount((prev) => Math.max(prev, Math.ceil(frac * steps)));
      },
      onEnd: () => setSpeaking(false),
      language: topic.language,
    });

    return () => {
      handle.cancel();
      timers.forEach(clearTimeout);
    };
    // resumeKey deliberately retriggers this effect: it's how "Continue
    // lesson" (after a doubt) resumes the explanation for the current sub-topic.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subIndex, topic.id, resumeKey]);

  useEffect(() => {
    const updated = { ...topic, progress: Math.max(topic.progress, progress) };
    setTopic(updated);
    topicStore.save(updated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress]);

  useEffect(() => stopSpeech, []); // stop speech on unmount

  const togglePause = () => {
    if (paused) {
      resumeSpeech();
      setPaused(false);
    } else {
      pauseSpeech();
      setPaused(true);
    }
  };

  const goNext = () => {
    stopSpeech();
    setPaused(false);
    if (!isLast) setSubIndex((i) => i + 1);
  };

  const goPrev = () => {
    stopSpeech();
    setPaused(false);
    if (subIndex > 0) setSubIndex((i) => i - 1);
  };

  const askDoubt = async () => {
    if (!doubt.trim() || !current) return;
    stopSpeech(); // pauses the lesson — only "Continue lesson" resumes it
    setAskingDoubt(true);
    setDoubtAnswer(null);
    setDoubtDiagram([]);
    try {
      const res = await fetch("/api/doubt", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeader()) },
        body: JSON.stringify({
          question: doubt.trim(),
          subtopic: current,
          fullTopicTitle: topic.title,
          language: topic.language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not answer");
      setDoubtAnswer(data.answer);
      setDoubtDiagram(data.diagram_steps ?? []);
      speak(data.answer, {
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
        language: topic.language,
      });
    } catch (err) {
      setDoubtAnswer(err instanceof Error ? err.message : "Something went wrong answering that.");
    } finally {
      setAskingDoubt(false);
      setDoubt("");
    }
  };

  const continueLesson = () => {
    stopSpeech();
    setDoubtAnswer(null);
    setDoubtDiagram([]);
    setResumeKey((k) => k + 1); // retriggers the explanation effect above
  };

  if (!current) {
    return <Card className="p-8 text-center text-muted">No sub-topics to show.</Card>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{topic.title}</h1>
          {topic.language === "hi" && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-accent/10 text-accent">
              हिंदी
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <Link href={`/notes/${topic.id}`} className="text-xs text-accent font-medium hover:underline">
            Exam notes
          </Link>
          <span className="text-xs text-muted">
            Sub-topic {subIndex + 1} / {subtopics.length}
          </span>
        </div>
      </div>
      <div className="mb-6">
        <ProgressBar percent={progress} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* LEFT: avatar + canvas, or the doubt pause screen */}
        <div className="lg:col-span-3 space-y-4">
          {doubtOpen ? (
            <>
              <Card className="p-6 border-accent/30">
                <div className="flex items-center gap-2 mb-2">
                  <MessageCircle size={15} className="text-accent" />
                  <p className="text-xs text-accent font-medium">
                    Lesson paused — clearing your doubt
                  </p>
                </div>
                {askingDoubt ? (
                  <p className="text-sm text-muted">Thinking…</p>
                ) : (
                  <p className="text-sm">{doubtAnswer}</p>
                )}
              </Card>

              <DiagramCanvas steps={doubtDiagram} revealCount={doubtDiagram.length} />

              <div className="flex items-center justify-end">
                <Button onClick={continueLesson} disabled={askingDoubt}>
                  <CornerDownLeft size={15} /> Continue lesson
                </Button>
              </div>
            </>
          ) : (
            <>
              <Card className="p-6">
                <div className="flex gap-6 items-start">
                  <Waveform speaking={speaking && !paused} />
                  <div className="flex-1">
                    <p className="text-xs text-accent font-medium mb-1">Now explaining</p>
                    <h2 className="font-semibold text-lg mb-2">{current.title}</h2>
                    <p className="text-sm text-muted">{current.explanation}</p>
                  </div>
                </div>
              </Card>

              <DiagramCanvas steps={current.diagram_steps} revealCount={revealCount} />

              <div className="flex items-center justify-between gap-2">
                <Button variant="secondary" onClick={goPrev} disabled={subIndex === 0}>
                  Back
                </Button>
                <Button variant="secondary" onClick={togglePause}>
                  {paused ? <Play size={15} /> : <Pause size={15} />}
                  {paused ? "Resume" : "Pause"}
                </Button>
                {isLast ? (
                  <Link href={`/quiz/${topic.id}`}>
                    <Button>
                      <ClipboardCheck size={15} /> Take a test on this topic
                    </Button>
                  </Link>
                ) : (
                  <Button onClick={goNext}>
                    Next <ArrowRight size={15} />
                  </Button>
                )}
              </div>
            </>
          )}
        </div>

        {/* RIGHT: definitions + doubt box */}
        <div className="lg:col-span-2 space-y-4">
          <div>
            <h3 className="text-sm font-medium text-muted mb-2">Key terms</h3>
            <div className="grid grid-cols-1 gap-3">
              {subtopics.slice(0, subIndex + 1).map((s) => (
                <DefinitionCard key={s.id} title={s.title} definition={s.definition} />
              ))}
            </div>
          </div>

          <Card className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <MessageCircle size={15} className="text-accent" />
              <p className="text-sm font-medium">Have a doubt?</p>
            </div>
            <div className="flex gap-2">
              <input
                value={doubt}
                onChange={(e) => setDoubt(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && askDoubt()}
                placeholder="Ask anytime — I'll pause and answer"
                disabled={askingDoubt}
                className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent/40 disabled:opacity-50"
              />
              <Button onClick={askDoubt} disabled={askingDoubt || !doubt.trim()} size="sm">
                <Send size={14} />
              </Button>
            </div>
            {doubtOpen && (
              <p className="text-xs text-muted mt-3">
                Answer shown on the left, with a quick diagram — hit{" "}
                <span className="text-accent font-medium">Continue lesson</span> when ready.
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
