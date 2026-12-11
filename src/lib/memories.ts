import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "./supabase/server";

export type Memory = {
  id: string;
  user_id: string;
  author_name: string | null;
  caption: string | null;
  media_path: string;
  media_type: "image" | "video";
  hidden: boolean;
  created_at: string;
  url: string;
};

/** Lista memórias visíveis para o usuário (RLS) e gera links assinados temporários (1h). */
export async function listMemories(supabase: SupabaseClient, includeHidden = false): Promise<Memory[]> {
  let q = supabase.from("memories").select("*").order("created_at", { ascending: false });
  if (!includeHidden) q = q.eq("hidden", false);
  const { data } = await q;
  if (!data?.length) return [];
  const { data: signed } = await createAdminClient()
    .storage.from("memories")
    .createSignedUrls(data.map((m) => m.media_path), 3600);
  const urls = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return data.map((m) => ({ ...m, url: urls.get(m.media_path) ?? "" }));
}
