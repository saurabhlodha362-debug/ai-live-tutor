"use client";

import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

const BAR_COUNT = 24;

export function Waveform({ speaking }: { speaking: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative w-28 h-28 rounded-full bg-accent/10 flex items-center justify-center mb-6">
        <motion.div
          className="absolute inset-0 rounded-full border-2 border-accent/30"
          animate={speaking ? { scale: [1, 1.15, 1], opacity: [0.6, 0.2, 0.6] } : { scale: 1, opacity: 0.3 }}
          transition={{ duration: 1.6, repeat: speaking ? Infinity : 0, ease: "easeInOut" }}
        />
        <Sparkles className="text-accent" size={30} />
      </div>

      <div className="flex items-end gap-1 h-10">
        {Array.from({ length: BAR_COUNT }).map((_, i) => (
          <motion.span
            key={i}
            className="w-1 rounded-full bg-accent"
            animate={
              speaking
                ? { height: [6, 8 + ((i * 7) % 28), 6] }
                : { height: 4 }
            }
            transition={{
              duration: 0.6 + (i % 5) * 0.08,
              repeat: speaking ? Infinity : 0,
              ease: "easeInOut",
              delay: i * 0.03,
            }}
            style={{ height: 4 }}
          />
        ))}
      </div>
      <p className="text-xs text-muted mt-4">{speaking ? "Speaking…" : "Paused"}</p>
    </div>
  );
}
