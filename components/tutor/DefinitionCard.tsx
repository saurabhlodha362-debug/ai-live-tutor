"use client";

import { useState } from "react";
import { motion } from "framer-motion";

export function DefinitionCard({ title, definition }: { title: string; definition: string }) {
  const [flipped, setFlipped] = useState(false);

  return (
    <div
      className="relative h-28 cursor-pointer [perspective:1000px]"
      onClick={() => setFlipped((f) => !f)}
    >
      <motion.div
        className="relative w-full h-full [transform-style:preserve-3d]"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="absolute inset-0 rounded-2xl border border-border bg-surface shadow-soft flex items-center justify-center p-4 [backface-visibility:hidden]">
          <p className="font-medium text-sm text-center">{title}</p>
        </div>
        <div
          className="absolute inset-0 rounded-2xl border border-accent/30 bg-accent/5 flex items-center justify-center p-4 text-center [backface-visibility:hidden]"
          style={{ transform: "rotateY(180deg)" }}
        >
          <p className="text-xs text-foreground">{definition}</p>
        </div>
      </motion.div>
    </div>
  );
}
