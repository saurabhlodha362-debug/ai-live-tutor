import { Topic } from "./types";
import { supabase, isSupabaseConfigured } from "./supabase";

const LOCAL_KEY = "ai-tutor-topics";

function readLocal(): Topic[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? (JSON.parse(raw) as Topic[]) : [];
  } catch {
    return [];
  }
}

function writeLocal(topics: Topic[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LOCAL_KEY, JSON.stringify(topics));
}

/**
 * Topic storage abstraction. Uses Supabase when NEXT_PUBLIC_SUPABASE_URL /
 * NEXT_PUBLIC_SUPABASE_ANON_KEY are set; otherwise falls back to
 * localStorage so the app is fully usable with zero backend setup.
 * Swap in real Supabase keys later — no component code needs to change.
 */
export const topicStore = {
  async list(userId: string): Promise<Topic[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from("topics")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) {
        console.error(error);
        return [];
      }
      return data as Topic[];
    }
    return readLocal().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async get(id: string): Promise<Topic | null> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase.from("topics").select("*").eq("id", id).single();
      return (data as Topic) ?? null;
    }
    return readLocal().find((t) => t.id === id) ?? null;
  },

  async save(topic: Topic, userId?: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.from("topics").upsert({ ...topic, user_id: userId });
      return;
    }
    const topics = readLocal();
    const idx = topics.findIndex((t) => t.id === topic.id);
    if (idx >= 0) topics[idx] = topic;
    else topics.unshift(topic);
    writeLocal(topics);
  },

  async remove(id: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.from("topics").delete().eq("id", id);
      return;
    }
    writeLocal(readLocal().filter((t) => t.id !== id));
  },
};
