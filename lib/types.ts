export type DiagramColor = "blue" | "green" | "orange" | "purple" | "red" | "teal";

// Keep this list in sync with ICONS in components/tutor/DiagramCanvas.tsx —
// it's the closed vocabulary the AI is instructed to pick icon names from.
export type DiagramIconName =
  | "atom" | "brain" | "book" | "cpu" | "database" | "globe" | "leaf" | "sun"
  | "droplet" | "zap" | "users" | "user" | "branch" | "layers" | "target"
  | "clock" | "calculator" | "code" | "flask" | "dna" | "heart" | "eye"
  | "flame" | "cloud" | "mountain" | "tree" | "factory" | "building" | "car"
  | "plane" | "rocket" | "battery" | "bulb" | "scale" | "shield" | "key"
  | "lock" | "network" | "server" | "chart-up" | "chart-down" | "pie-chart"
  | "bar-chart" | "image" | "mic" | "volume" | "wifi" | "phone" | "laptop"
  | "monitor" | "camera" | "map-pin" | "compass" | "coins" | "bone" | "ear"
  | "egg" | "seedling" | "recycle" | "thermometer" | "wind" | "waves"
  | "gauge" | "link" | "box" | "puzzle" | "filter" | "search" | "star";

export interface DiagramStep {
  type: "box" | "arrow" | "line" | "text" | "circle" | "icon" | "label";
  text?: string;
  x?: number;
  y?: number;
  from?: string;
  to?: string;
  id?: string;
  color?: DiagramColor;
  icon?: DiagramIconName;
  dashed?: boolean; // for line/arrow — use for a weaker/indirect relationship
}

export interface Subtopic {
  id: string;
  title: string;
  definition: string;
  explanation: string;
  diagram_steps: DiagramStep[];
}

export type Language = "en" | "hi";

export interface Topic {
  id: string;
  title: string;
  sourceType: "pdf" | "image" | "text" | "typed";
  rawText: string;
  imageBase64?: string;
  mimeType?: string;
  subtopics: Subtopic[];
  progress: number; // 0-100
  createdAt: string;
  lastScore?: number;
  quiz?: QuizQuestion[];
  language?: Language; // defaults to "en" when absent
}

export interface QuizQuestion {
  id: string;
  subtopicId: string;
  type: "mcq" | "short";
  question: string;
  options?: string[];
  correctAnswer: string;
}

export interface QuizResult {
  topicId: string;
  score: number;
  total: number;
  weakSubtopicIds: string[];
  takenAt: string;
}
