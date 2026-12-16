"use client";

import { AnimatePresence, motion } from "framer-motion";
import { DiagramStep } from "@/lib/types";

const WIDTH = 800;
const HEIGHT = 450;

export function DiagramCanvas({
  steps,
  revealCount,
}: {
  steps: DiagramStep[];
  revealCount: number;
}) {
  const visible = steps.slice(0, revealCount);
  const nodeById = (id?: string) => steps.find((s) => s.id === id);

  return (
    <div className="w-full aspect-[800/450] bg-surface rounded-2xl border border-border shadow-soft overflow-hidden relative">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full h-full"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* faint whiteboard grid */}
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="var(--border)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={WIDTH} height={HEIGHT} fill="url(#grid)" opacity={0.5} />

        <AnimatePresence>
          {visible.map((step, i) => {
            if (step.type === "arrow") {
              const from = nodeById(step.from);
              const to = nodeById(step.to);
              if (!from || !to) return null;
              const x1 = (from.x ?? 0) + 60;
              const y1 = (from.y ?? 0) + 20;
              const x2 = to.x ?? 0;
              const y2 = (to.y ?? 0) + 20;
              return (
                <motion.g key={`arrow-${i}`}>
                  <motion.line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#0A84FF"
                    strokeWidth={2.5}
                    markerEnd="url(#arrowhead)"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                  />
                </motion.g>
              );
            }

            if (step.type === "box") {
              return (
                <motion.g
                  key={step.id}
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                >
                  <rect
                    x={step.x}
                    y={step.y}
                    width={120}
                    height={48}
                    rx={14}
                    fill="var(--surface)"
                    stroke="#0A84FF"
                    strokeWidth={2}
                  />
                  <text
                    x={(step.x ?? 0) + 60}
                    y={(step.y ?? 0) + 29}
                    textAnchor="middle"
                    fontSize="14"
                    fontWeight={600}
                    fill="var(--foreground)"
                  >
                    {step.text}
                  </text>
                </motion.g>
              );
            }

            if (step.type === "circle") {
              return (
                <motion.g
                  key={step.id}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                >
                  <circle
                    cx={(step.x ?? 0) + 50}
                    cy={(step.y ?? 0) + 24}
                    r={50}
                    fill="var(--surface)"
                    stroke="#0A84FF"
                    strokeWidth={2}
                  />
                  <text
                    x={(step.x ?? 0) + 50}
                    y={(step.y ?? 0) + 29}
                    textAnchor="middle"
                    fontSize="13"
                    fontWeight={600}
                    fill="var(--foreground)"
                  >
                    {step.text}
                  </text>
                </motion.g>
              );
            }

            // plain text / note
            return (
              <motion.text
                key={step.id ?? i}
                x={step.x}
                y={step.y}
                fontSize="13"
                fill="var(--muted)"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.4 }}
              >
                {step.text}
              </motion.text>
            );
          })}
        </AnimatePresence>

        <defs>
          <marker id="arrowhead" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#0A84FF" />
          </marker>
        </defs>
      </svg>

      {visible.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-muted">
          Drawing will appear here…
        </div>
      )}
    </div>
  );
}
