"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Atom, Brain, Book, Cpu, Database, Globe, Leaf, Sun, Droplet, Zap, Users,
  User, GitBranch, Layers, Target, Clock, Calculator, Code, FlaskConical,
  Dna, Heart, Eye, Flame, Cloud, Mountain, TreePine, Factory, Building2,
  Car, Plane, Rocket, Battery, Lightbulb, Scale, Shield, Key, Lock, Network,
  Server, TrendingUp, TrendingDown, PieChart, BarChart3, Image as ImageIcon,
  Mic, Volume2, Wifi, Smartphone, Laptop, Monitor, Camera, MapPin, Compass,
  Coins, Bone, Ear, Egg, Sprout, Recycle, Thermometer, Wind, Waves, Gauge,
  Link2, Box as BoxIcon, Puzzle, Filter, Search, Star, HelpCircle,
  type LucideIcon,
} from "lucide-react";
import { DiagramColor, DiagramIconName, DiagramStep } from "@/lib/types";

const WIDTH = 800;
const HEIGHT = 450;
const BOX_W = 130;
const BOX_H = 52;
const CHARS_PER_LINE = 15;

// Closed vocabulary — keep in sync with DiagramIconName in lib/types.ts.
const ICONS: Record<DiagramIconName, LucideIcon> = {
  atom: Atom, brain: Brain, book: Book, cpu: Cpu, database: Database,
  globe: Globe, leaf: Leaf, sun: Sun, droplet: Droplet, zap: Zap,
  users: Users, user: User, branch: GitBranch, layers: Layers,
  target: Target, clock: Clock, calculator: Calculator, code: Code,
  flask: FlaskConical, dna: Dna, heart: Heart, eye: Eye, flame: Flame,
  cloud: Cloud, mountain: Mountain, tree: TreePine, factory: Factory,
  building: Building2, car: Car, plane: Plane, rocket: Rocket,
  battery: Battery, bulb: Lightbulb, scale: Scale, shield: Shield,
  key: Key, lock: Lock, network: Network, server: Server,
  "chart-up": TrendingUp, "chart-down": TrendingDown, "pie-chart": PieChart,
  "bar-chart": BarChart3, image: ImageIcon, mic: Mic, volume: Volume2,
  wifi: Wifi, phone: Smartphone, laptop: Laptop, monitor: Monitor,
  camera: Camera, "map-pin": MapPin, compass: Compass, coins: Coins,
  bone: Bone, ear: Ear, egg: Egg, seedling: Sprout, recycle: Recycle,
  thermometer: Thermometer, wind: Wind, waves: Waves, gauge: Gauge,
  link: Link2, box: BoxIcon, puzzle: Puzzle, filter: Filter, search: Search,
  star: Star,
};

const PALETTE: Record<DiagramColor, { stroke: string; fill: string; text: string }> = {
  blue: { stroke: "#0A84FF", fill: "rgba(10,132,255,0.08)", text: "#0A84FF" },
  green: { stroke: "#30D158", fill: "rgba(48,209,88,0.1)", text: "#1f9e46" },
  orange: { stroke: "#FF9F0A", fill: "rgba(255,159,10,0.1)", text: "#c97a00" },
  purple: { stroke: "#BF5AF2", fill: "rgba(191,90,242,0.1)", text: "#9b3ddb" },
  red: { stroke: "#FF453A", fill: "rgba(255,69,58,0.1)", text: "#e0352b" },
  teal: { stroke: "#64D2FF", fill: "rgba(100,210,255,0.1)", text: "#0ea8d9" },
};

function colorOf(step: DiagramStep) {
  return PALETTE[step.color ?? "blue"];
}

/** Wrap text into tspans of ~CHARS_PER_LINE chars, breaking on word boundaries. */
function wrapLines(text: string, maxLines = 3): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > CHARS_PER_LINE && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
    if (lines.length === maxLines - 1) break;
  }
  if (current) lines.push(current);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[lines.length - 1] = lines[lines.length - 1].slice(0, CHARS_PER_LINE - 1) + "…";
  }
  return lines;
}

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
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="var(--border)" strokeWidth="1" />
          </pattern>
          <marker id="arrowhead" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#0A84FF" />
          </marker>
          {(Object.keys(PALETTE) as DiagramColor[]).map((c) => (
            <marker
              key={c}
              id={`arrowhead-${c}`}
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="4"
              orient="auto"
            >
              <path d="M0,0 L8,4 L0,8 Z" fill={PALETTE[c].stroke} />
            </marker>
          ))}
        </defs>
        <rect width={WIDTH} height={HEIGHT} fill="url(#grid)" opacity={0.5} />

        <AnimatePresence>
          {visible.map((step, i) => {
            const c = colorOf(step);

            if (step.type === "arrow" || step.type === "line") {
              const from = nodeById(step.from);
              const to = nodeById(step.to);
              if (!from || !to) return null;
              const x1 = (from.x ?? 0) + BOX_W / 2;
              const y1 = (from.y ?? 0) + BOX_H / 2;
              const x2 = (to.x ?? 0) + BOX_W / 2;
              const y2 = (to.y ?? 0) + BOX_H / 2;
              // Shorten the line slightly so it doesn't visually overlap the node shapes
              const dx = x2 - x1;
              const dy = y2 - y1;
              const len = Math.hypot(dx, dy) || 1;
              const pad = 68;
              const sx = x1 + (dx / len) * Math.min(pad, len / 2);
              const sy = y1 + (dy / len) * Math.min(pad, len / 2);
              const ex = x2 - (dx / len) * Math.min(pad, len / 2);
              const ey = y2 - (dy / len) * Math.min(pad, len / 2);
              return (
                <motion.g key={`line-${step.id ?? i}`}>
                  <motion.line
                    x1={sx}
                    y1={sy}
                    x2={ex}
                    y2={ey}
                    stroke={c.stroke}
                    strokeWidth={2.5}
                    strokeDasharray={step.dashed ? "6 5" : undefined}
                    markerEnd={step.type === "arrow" ? `url(#arrowhead-${step.color ?? "blue"})` : undefined}
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                  />
                </motion.g>
              );
            }

            if (step.type === "box") {
              const lines = wrapLines(step.text ?? "", 3);
              const lineHeight = 15;
              const startY = BOX_H / 2 - ((lines.length - 1) * lineHeight) / 2 + 5;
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
                    width={BOX_W}
                    height={BOX_H}
                    rx={14}
                    fill={c.fill}
                    stroke={c.stroke}
                    strokeWidth={2}
                  />
                  {lines.map((line, li) => (
                    <text
                      key={li}
                      x={(step.x ?? 0) + BOX_W / 2}
                      y={(step.y ?? 0) + startY + li * lineHeight}
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight={600}
                      fill="var(--foreground)"
                    >
                      {line}
                    </text>
                  ))}
                </motion.g>
              );
            }

            if (step.type === "circle") {
              const r = 52;
              const lines = wrapLines(step.text ?? "", 2);
              const lineHeight = 14;
              const startY = -((lines.length - 1) * lineHeight) / 2 + 5;
              return (
                <motion.g
                  key={step.id}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                >
                  <circle
                    cx={(step.x ?? 0) + BOX_W / 2}
                    cy={(step.y ?? 0) + BOX_H / 2}
                    r={r}
                    fill={c.fill}
                    stroke={c.stroke}
                    strokeWidth={2}
                  />
                  {lines.map((line, li) => (
                    <text
                      key={li}
                      x={(step.x ?? 0) + BOX_W / 2}
                      y={(step.y ?? 0) + BOX_H / 2 + startY + li * lineHeight}
                      textAnchor="middle"
                      fontSize="12.5"
                      fontWeight={600}
                      fill="var(--foreground)"
                    >
                      {line}
                    </text>
                  ))}
                </motion.g>
              );
            }

            if (step.type === "icon") {
              const Icon = (step.icon && ICONS[step.icon]) || HelpCircle;
              const size = 34;
              const cx = (step.x ?? 0) + BOX_W / 2;
              const cy = (step.y ?? 0) + 26;
              const lines = wrapLines(step.text ?? "", 2);
              return (
                <motion.g
                  key={step.id}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                >
                  <circle cx={cx} cy={cy} r={30} fill={c.fill} stroke={c.stroke} strokeWidth={2} />
                  <svg
                    x={cx - size / 2}
                    y={cy - size / 2}
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                  >
                    <Icon color={c.stroke} size={24} strokeWidth={2} />
                  </svg>
                  {lines.map((line, li) => (
                    <text
                      key={li}
                      x={cx}
                      y={cy + 46 + li * 14}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight={600}
                      fill="var(--foreground)"
                    >
                      {line}
                    </text>
                  ))}
                </motion.g>
              );
            }

            if (step.type === "label") {
              return (
                <motion.g
                  key={step.id ?? i}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.4 }}
                >
                  <text
                    x={step.x}
                    y={step.y}
                    fontSize="16"
                    fontWeight={700}
                    fill={c.text}
                  >
                    {step.text}
                  </text>
                  <line
                    x1={step.x}
                    y1={(step.y ?? 0) + 6}
                    x2={(step.x ?? 0) + Math.min(220, (step.text?.length ?? 0) * 8)}
                    y2={(step.y ?? 0) + 6}
                    stroke={c.stroke}
                    strokeWidth={2}
                    opacity={0.4}
                  />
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
      </svg>

      {visible.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-muted">
          Drawing will appear here…
        </div>
      )}
    </div>
  );
}
