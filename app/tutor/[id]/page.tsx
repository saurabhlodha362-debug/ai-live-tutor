"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { DashboardShell } from "@/components/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { topicStore } from "@/lib/storage";
import { getAuthHeader } from "@/lib/firebase";
import { Topic } from "@/lib/types";
import { Loader, Sparkles, AlertTriangle } from "lucide-react";
import { TutorSession } from "@/components/tutor/TutorSession";

export const dynamic = "force-dynamic";

type Phase = "loading" | "needs-generation" | "generating" | "ready" | "error";

export default function TutorPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-20">
          <Loader className="animate-spin text-accent" size={24} />
        </div>
      }
    >
      <TutorPageInner />
    </Suspense>
  );
}

function TutorPageInner() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const focusSubtopicId = searchParams.get("subtopic");
  const [topic, setTopic] = useState<Topic | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState("");

  const generate = useCallback(async (t: Topic) => {
    setPhase("generating");
    setError("");
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeader()) },
        body: JSON.stringify({
          text: t.rawText,
          imageBase64: t.imageBase64,
          mimeType: t.mimeType,
          language: t.language ?? "en",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");
      const updated: Topic = { ...t, subtopics: data.subtopics };
      await topicStore.save(updated);
      setTopic(updated);
      setPhase("ready");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    topicStore.get(id).then((t) => {
      if (!t) {
        setPhase("error");
        setError("Topic not found.");
        return;
      }
      setTopic(t);
      if (t.subtopics?.length) {
        setPhase("ready");
      } else {
        setPhase("needs-generation");
        generate(t);
      }
    });
  }, [id, generate]);

  return (
    <ProtectedRoute>
      <DashboardShell>
        {phase === "loading" && (
          <div className="flex justify-center py-20">
            <Loader className="animate-spin text-accent" size={24} />
          </div>
        )}

        {(phase === "needs-generation" || phase === "generating") && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-24 text-center"
          >
            <div className="w-16 h-16 rounded-2xl bg-accent/10 flex items-center justify-center mb-5">
              <Sparkles className="text-accent animate-pulse" size={28} />
            </div>
            <p className="font-medium mb-1">Building your lesson…</p>
            <p className="text-sm text-muted max-w-sm">
              Breaking {topic?.title ?? "this topic"} into sub-topics, definitions, and whiteboard diagrams.
            </p>
          </motion.div>
        )}

        {phase === "error" && (
          <Card className="p-8 text-center max-w-md mx-auto">
            <AlertTriangle className="text-red-500 mx-auto mb-3" size={28} />
            <p className="font-medium mb-1">Couldn&apos;t build the lesson</p>
            <p className="text-sm text-muted mb-5">{error}</p>
            {error.includes("GEMINI_API_KEY") ? (
              <p className="text-xs text-muted">
                Add <code className="px-1 rounded bg-surface-hover">GEMINI_API_KEY</code> to{" "}
                <code className="px-1 rounded bg-surface-hover">.env.local</code>, then retry.
              </p>
            ) : (
              topic && <Button onClick={() => generate(topic)}>Retry</Button>
            )}
          </Card>
        )}

        {phase === "ready" && topic && (
          <TutorSession
            topic={topic}
            initialSubtopicId={focusSubtopicId ?? undefined}
          />
        )}
      </DashboardShell>
    </ProtectedRoute>
  );
}
