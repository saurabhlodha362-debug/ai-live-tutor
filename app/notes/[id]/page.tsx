"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { DashboardShell } from "@/components/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DiagramCanvas } from "@/components/tutor/DiagramCanvas";
import { topicStore } from "@/lib/storage";
import { Topic, DiagramColor } from "@/lib/types";
import { Loader, Printer, ArrowLeft } from "lucide-react";

// Cycle of sticky-note accent colors, one per sub-topic card.
const NOTE_COLORS: DiagramColor[] = ["blue", "green", "orange", "purple", "teal", "red"];
const NOTE_BG: Record<DiagramColor, string> = {
  blue: "bg-[#eaf4ff] dark:bg-[#132132] border-[#9fd1ff]",
  green: "bg-[#eafbf0] dark:bg-[#0f2a1b] border-[#9fe8bb]",
  orange: "bg-[#fff6e8] dark:bg-[#2b2210] border-[#ffd896]",
  purple: "bg-[#f6ecff] dark:bg-[#24152e] border-[#d8aeff]",
  teal: "bg-[#e9fbff] dark:bg-[#0e2a30] border-[#9de8f5]",
  red: "bg-[#fff0ee] dark:bg-[#2b1512] border-[#ffb3a8]",
};

export default function NotesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-20">
          <Loader className="animate-spin text-accent" size={24} />
        </div>
      }
    >
      <NotesPageInner />
    </Suspense>
  );
}

function NotesPageInner() {
  const { id } = useParams<{ id: string }>();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    topicStore.get(id).then((t) => {
      setTopic(t);
      setLoading(false);
    });
  }, [id]);

  return (
    <ProtectedRoute>
      <DashboardShell>
        {loading && (
          <div className="flex justify-center py-20">
            <Loader className="animate-spin text-accent" size={24} />
          </div>
        )}

        {!loading && !topic && (
          <Card className="p-8 text-center max-w-md mx-auto">
            <p className="font-medium">Topic not found.</p>
          </Card>
        )}

        {!loading && topic && (
          <div>
            <div className="flex items-center justify-between mb-6 print:hidden">
              <Link href={`/tutor/${topic.id}`}>
                <Button variant="secondary">
                  <ArrowLeft size={15} /> Back to lesson
                </Button>
              </Link>
              <Button onClick={() => window.print()}>
                <Printer size={15} /> Save as PDF
              </Button>
            </div>

            <h1 className="text-2xl font-semibold tracking-tight mb-1">{topic.title}</h1>
            <p className="text-sm text-muted mb-8">
              Exam-ready notes — {topic.subtopics.length} sub-topics
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {topic.subtopics.map((s, i) => {
                const color = NOTE_COLORS[i % NOTE_COLORS.length];
                return (
                  <Card
                    key={s.id}
                    className={`p-5 border-2 ${NOTE_BG[color]} print:break-inside-avoid`}
                    style={{ transform: i % 2 === 0 ? "rotate(-0.4deg)" : "rotate(0.4deg)" }}
                  >
                    <p
                      className="text-xl font-bold mb-2"
                      style={{ fontFamily: "'Comic Sans MS', 'Segoe Print', cursive" }}
                    >
                      {i + 1}. {s.title}
                    </p>

                    <div className="mb-3">
                      <p className="text-[11px] uppercase tracking-wide text-muted font-semibold mb-1">
                        Definition
                      </p>
                      <p
                        className="text-[15px] leading-snug"
                        style={{ fontFamily: "'Comic Sans MS', 'Segoe Print', cursive" }}
                      >
                        {s.definition}
                      </p>
                    </div>

                    <div className="mb-4">
                      <p className="text-[11px] uppercase tracking-wide text-muted font-semibold mb-1">
                        Explanation
                      </p>
                      <p
                        className="text-[14px] leading-snug"
                        style={{ fontFamily: "'Comic Sans MS', 'Segoe Print', cursive" }}
                      >
                        {s.explanation}
                      </p>
                    </div>

                    {s.diagram_steps.length > 0 && (
                      <DiagramCanvas steps={s.diagram_steps} revealCount={s.diagram_steps.length} />
                    )}
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </DashboardShell>
    </ProtectedRoute>
  );
}
