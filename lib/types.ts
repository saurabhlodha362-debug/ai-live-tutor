export interface DiagramStep {
  type: "box" | "arrow" | "text" | "circle";
  text?: string;
  x?: number;
  y?: number;
  from?: string;
  to?: string;
  id?: string;
}

export interface Subtopic {
  id: string;
  title: string;
  definition: string;
  explanation: string;
  diagram_steps: DiagramStep[];
}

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
