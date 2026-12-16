"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { DashboardShell } from "@/components/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { topicStore } from "@/lib/storage";
import { getAuthHeader } from "@/lib/firebase";
import { Topic, QuizQuestion } from "@/lib/types";
import { Loader, Sparkles, CheckCircle2, XCircle, RotateCcw, AlertTriangle } from "lucide-react";

export const dynamic = "force-dynamic";

type Phase = "loading" | "generating" | "taking" | "grading" | "results" | "error";
type GradedResult = { id: string; correct: boolean; feedback?: string };

export default function QuizPage() {
  const { id } = useParams<{ id: string }>();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<GradedResult[]>([]);
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState("");

  const generateQuiz = useCallback(async (t: Topic) => {
    setPhase("generating");
    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeader()) },
        body: JSON.stringify({ subtopics: t.subtopics, language: t.language ?? "en" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not generate quiz");
      setQuestions(data.questions);
      await topicStore.save({ ...t, quiz: data.questions });
      setPhase("taking");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate quiz");
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    topicStore.get(id).then((t) => {
      if (!t || !t.subtopics?.length) {
        setError("Finish the lesson before taking a quiz.");
        setPhase("error");
        return;
      }
      setTopic(t);
      if (t.quiz?.length) {
        setQuestions(t.quiz);
        setPhase("taking");
      } else {
        generateQuiz(t);
      }
    });
  }, [id, generateQuiz]);

  const submit = async () => {
    if (!topic) return;
    setPhase("grading");
    const mcqResults: GradedResult[] = [];
    const shortItems: { id: string; question: string; correctAnswer: string; userAnswer: string }[] = [];

    questions.forEach((q) => {
      const userAnswer = answers[q.id] || "";
      if (q.type === "mcq") {
        mcqResults.push({
          id: q.id,
          correct: userAnswer.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase(),
        });
      } else {
        shortItems.push({ id: q.id, question: q.question, correctAnswer: q.correctAnswer, userAnswer });
      }
    });

    let shortResults: GradedResult[] = [];
    if (shortItems.length) {
      try {
        const res = await fetch("/api/grade", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(await getAuthHeader()) },
          body: JSON.stringify({ items: shortItems }),
        });
        const data = await res.json();
        if (res.ok) shortResults = data.results;
      } catch {
        // fall through — short answers just won't be graded if AI call fails
      }
    }

    const combined = [...mcqResults, ...shortResults];
    setResults(combined);

    const score = combined.filter((r) => r.correct).length;
    const weakSubtopicIds = Array.from(
      new Set(
        combined
          .filter((r) => !r.correct)
          .map((r) => questions.find((q) => q.id === r.id)?.subtopicId)
          .filter(Boolean) as string[]
      )
    );

    const updated: Topic = {
      ...topic,
      lastScore: Math.round((score / Math.max(1, questions.length)) * 100),
    };
    await topicStore.save(updated);
    setTopic(updated);
    (updated as Topic & { _weak?: string[] })._weak = weakSubtopicIds;
    setPhase("results");
  };

  const weakSubtopicIds = Array.from(
    new Set(
      results
        .filter((r) => !r.correct)
        .map((r) => questions.find((q) => q.id === r.id)?.subtopicId)
        .filter(Boolean) as string[]
    )
  );
  const score = results.filter((r) => r.correct).length;

  return (
    <ProtectedRoute>
      <DashboardShell>
        {phase === "loading" && (
          <div className="flex justify-center py-20">
            <Loader className="animate-spin text-accent" size={24} />
          </div>
        )}

        {phase === "generating" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-24 text-center"
          >
            <div className="w-16 h-16 rounded-2xl bg-accent/10 flex items-center justify-center mb-5">
              <Sparkles className="text-accent animate-pulse" size={28} />
            </div>
            <p className="font-medium mb-1">Writing your quiz…</p>
            <p className="text-sm text-muted">Pulling questions from everything you just learned.</p>
          </motion.div>
        )}

        {phase === "error" && (
          <Card className="p-8 text-center max-w-md mx-auto">
            <AlertTriangle className="text-red-500 mx-auto mb-3" size={28} />
            <p className="font-medium mb-1">Couldn&apos;t load the quiz</p>
            <p className="text-sm text-muted">{error}</p>
          </Card>
        )}

        {(phase === "taking" || phase === "grading") && topic && (
          <div>
            <h1 className="text-2xl font-semibold tracking-tight mb-1">Quiz: {topic.title}</h1>
            <p className="text-sm text-muted mb-6">{questions.length} questions · instant scoring</p>

            <div className="space-y-4 mb-6">
              {questions.map((q, i) => (
                <Card key={q.id} className="p-5">
                  <p className="text-xs text-muted mb-1">Question {i + 1}</p>
                  <p className="font-medium mb-3">{q.question}</p>
                  {q.type === "mcq" && q.options ? (
                    <div className="space-y-2">
                      {q.options.map((opt) => (
                        <label
                          key={opt}
                          className="flex items-center gap-2 text-sm p-2.5 rounded-xl border border-border hover:bg-surface-hover cursor-pointer has-[:checked]:border-accent has-[:checked]:bg-accent/5"
                        >
                          <input
                            type="radio"
                            name={q.id}
                            value={opt}
                            checked={answers[q.id] === opt}
                            onChange={() => setAnswers((a) => ({ ...a, [q.id]: opt }))}
                            className="accent-accent"
                          />
                          {opt}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <textarea
                      value={answers[q.id] || ""}
                      onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                      placeholder="Type your answer…"
                      rows={2}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent/40"
                    />
                  )}
                </Card>
              ))}
            </div>

            <Button onClick={submit} disabled={phase === "grading"} size="lg" className="w-full">
              {phase === "grading" ? (
                <>
                  <Loader className="animate-spin" size={16} /> Grading…
                </>
              ) : (
                "Submit answers"
              )}
            </Button>
          </div>
        )}

        {phase === "results" && topic && (
          <div>
            <Card className="p-8 text-center mb-6">
              <p className="text-sm text-muted mb-1">Your score</p>
              <p className="text-4xl font-semibold tracking-tight mb-1">
                {score} / {questions.length}
              </p>
              <p className="text-sm text-muted">{topic.lastScore}% correct</p>
            </Card>

            <div className="space-y-3 mb-6">
              {questions.map((q) => {
                const r = results.find((res) => res.id === q.id);
                return (
                  <Card key={q.id} className="p-4 flex items-start gap-3">
                    {r?.correct ? (
                      <CheckCircle2 className="text-green-500 mt-0.5 shrink-0" size={18} />
                    ) : (
                      <XCircle className="text-red-500 mt-0.5 shrink-0" size={18} />
                    )}
                    <div>
                      <p className="text-sm font-medium">{q.question}</p>
                      <p className="text-xs text-muted mt-1">
                        Your answer: {answers[q.id] || "—"}
                        {!r?.correct && <> · Correct: {q.correctAnswer}</>}
                      </p>
                      {r?.feedback && <p className="text-xs text-muted mt-1">{r.feedback}</p>}
                    </div>
                  </Card>
                );
              })}
            </div>

            {weakSubtopicIds.length > 0 && (
              <Card className="p-5 mb-6">
                <p className="text-sm font-medium mb-3">Topics to revisit</p>
                <div className="flex flex-wrap gap-2">
                  {weakSubtopicIds.map((sid) => {
                    const s = topic.subtopics.find((st) => st.id === sid);
                    if (!s) return null;
                    return (
                      <Link key={sid} href={`/tutor/${topic.id}?subtopic=${sid}`}>
                        <Button variant="secondary" size="sm">
                          <RotateCcw size={13} /> Re-explain &quot;{s.title}&quot;
                        </Button>
                      </Link>
                    );
                  })}
                </div>
              </Card>
            )}

            <Link href="/dashboard">
              <Button variant="secondary" className="w-full">
                Back to dashboard
              </Button>
            </Link>
          </div>
        )}
      </DashboardShell>
    </ProtectedRoute>
  );
}
