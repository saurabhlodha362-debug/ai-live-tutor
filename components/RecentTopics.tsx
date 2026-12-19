"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { FileText, Image as ImageIcon, Type, Trash2, StickyNote } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { topicStore } from "@/lib/storage";
import { Topic } from "@/lib/types";

const iconFor = {
  pdf: FileText,
  image: ImageIcon,
  text: FileText,
  typed: Type,
};

export function RecentTopics({ refreshKey }: { refreshKey: number }) {
  const { user } = useAuth();
  const router = useRouter();
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    topicStore.list(user.uid).then((t) => {
      setTopics(t);
      setLoading(false);
    });
  }, [user, refreshKey]);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await topicStore.remove(id);
    setTopics((prev) => prev.filter((t) => t.id !== id));
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="h-24 animate-pulse bg-surface-hover" />
        ))}
      </div>
    );
  }

  if (topics.length === 0) {
    return (
      <Card className="p-5 text-sm text-muted">
        No topics yet — your sessions will appear here.
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {topics.map((topic, i) => {
        const Icon = iconFor[topic.sourceType] ?? FileText;
        return (
          <motion.div
            key={topic.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Link href={`/tutor/${topic.id}`}>
              <Card className="p-5 hover:bg-surface-hover transition-colors group relative">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-9 h-9 rounded-xl bg-accent/10 flex items-center justify-center">
                    <Icon className="text-accent" size={16} />
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {topic.subtopics?.length > 0 && (
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          router.push(`/notes/${topic.id}`);
                        }}
                        className="text-muted hover:text-accent"
                        aria-label="View exam notes"
                      >
                        <StickyNote size={14} />
                      </button>
                    )}
                    <button
                      onClick={(e) => handleDelete(topic.id, e)}
                      className="text-muted hover:text-red-500"
                      aria-label="Delete topic"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <p className="font-medium text-sm mb-2 line-clamp-2">{topic.title}</p>
                <div className="w-full h-1.5 rounded-full bg-border overflow-hidden">
                  <div
                    className="h-full bg-accent rounded-full transition-all"
                    style={{ width: `${topic.progress}%` }}
                  />
                </div>
                <p className="text-xs text-muted mt-2">{topic.progress}% complete</p>
              </Card>
            </Link>
          </motion.div>
        );
      })}
    </div>
  );
}
