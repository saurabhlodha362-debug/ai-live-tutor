"use client";

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { v4 as uuid } from "uuid";
import { UploadCloud, FileText, Image as ImageIcon, Loader, Send } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { topicStore } from "@/lib/storage";
import { useAuth } from "@/contexts/AuthContext";
import { Language, Topic } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ParsedResponse {
  sourceType: "pdf" | "image" | "text" | "typed";
  title: string;
  text?: string;
  imageBase64?: string;
  mimeType?: string;
}

export function UploadZone({ onCreated }: { onCreated?: () => void }) {
  const [typedTopic, setTypedTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [language, setLanguage] = useState<Language>("en");
  const router = useRouter();
  const { user } = useAuth();

  const createTopicFromParsed = useCallback(
    async (parsed: ParsedResponse) => {
      const topic: Topic = {
        id: uuid(),
        title: parsed.title || "Untitled topic",
        sourceType: parsed.sourceType,
        rawText: parsed.text || "[image uploaded — processed by AI vision in tutor]",
        imageBase64: parsed.imageBase64,
        mimeType: parsed.mimeType,
        subtopics: [],
        progress: 0,
        createdAt: new Date().toISOString(),
        language,
      };
      await topicStore.save(topic, user?.uid);
      onCreated?.();
      router.push(`/tutor/${topic.id}`);
    },
    [onCreated, router, user, language]
  );

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      if (!file) return;
      setError("");
      setBusy(true);
      try {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/parse", { method: "POST", body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Parse failed");
        await createTopicFromParsed(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong");
      } finally {
        setBusy(false);
      }
    },
    [createTopicFromParsed]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    accept: {
      "application/pdf": [".pdf"],
      "text/plain": [".txt"],
      "text/markdown": [".md"],
      "image/png": [".png"],
      "image/jpeg": [".jpg", ".jpeg"],
      "image/webp": [".webp"],
    },
  });

  const handleTypedSubmit = async () => {
    if (!typedTopic.trim()) return;
    setError("");
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("topic", typedTopic.trim());
      const res = await fetch("/api/parse", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      await createTopicFromParsed(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card
        {...getRootProps()}
        className={cn(
          "border-dashed border-2 flex flex-col items-center justify-center text-center py-14 px-6 cursor-pointer transition-colors",
          isDragActive ? "bg-accent/5 border-accent" : "hover:bg-surface-hover"
        )}
      >
        <input {...getInputProps()} />
        <AnimatePresence mode="wait">
          {busy ? (
            <motion.div
              key="busy"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center"
            >
              <Loader className="animate-spin text-accent mb-4" size={24} />
              <p className="text-sm text-muted">Processing your material…</p>
            </motion.div>
          ) : (
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center"
            >
              <div className="w-14 h-14 rounded-2xl bg-accent/10 flex items-center justify-center mb-4">
                <UploadCloud className="text-accent" size={24} />
              </div>
              <p className="font-medium mb-1">
                {isDragActive ? "Drop it here" : "Drop a PDF, image, or text file"}
              </p>
              <p className="text-sm text-muted flex items-center gap-2">
                <FileText size={14} /> PDF / TXT &nbsp;
                <ImageIcon size={14} /> PNG / JPG
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      <div className="flex items-center justify-center gap-2">
        <span className="text-xs text-muted">Explain in:</span>
        <div className="inline-flex rounded-full border border-border p-0.5 bg-surface">
          <button
            type="button"
            onClick={() => setLanguage("en")}
            className={cn(
              "px-3 py-1 rounded-full text-xs font-medium transition-colors",
              language === "en" ? "bg-accent text-white" : "text-muted hover:text-foreground"
            )}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLanguage("hi")}
            className={cn(
              "px-3 py-1 rounded-full text-xs font-medium transition-colors",
              language === "hi" ? "bg-accent text-white" : "text-muted hover:text-foreground"
            )}
          >
            हिंदी
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted">or type a topic</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <div className="flex gap-2">
        <input
          value={typedTopic}
          onChange={(e) => setTypedTopic(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleTypedSubmit()}
          placeholder="e.g. Binary Search Trees, Photosynthesis, Newton's Laws…"
          disabled={busy}
          className="flex-1 rounded-2xl border border-border bg-surface px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent/40 disabled:opacity-50"
        />
        <Button onClick={handleTypedSubmit} disabled={busy || !typedTopic.trim()}>
          <Send size={15} />
        </Button>
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
