"use client";
import { useCallback, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";

type LikeRow = Record<string, string>;

/** Curtidas genéricas: tabela (ex.: song_likes) com colunas <fk> e user_id. */
export function useLikes(supabase: SupabaseClient, table: string, fk: string, userId: string) {
  const [rows, setRows] = useState<LikeRow[]>([]);

  const load = useCallback(async () => {
    const { data } = await supabase.from(table).select(`${fk}, user_id`);
    setRows((data as unknown as LikeRow[]) ?? []);
  }, [supabase, table, fk]);

  const count = (id: string) => rows.filter((r) => r[fk] === id).length;
  const liked = (id: string) => rows.some((r) => r[fk] === id && r.user_id === userId);

  async function toggle(id: string) {
    const wasLiked = liked(id);
    setRows((rs) => (wasLiked ? rs.filter((r) => !(r[fk] === id && r.user_id === userId)) : [...rs, { [fk]: id, user_id: userId }]));
    const { error } = wasLiked
      ? await supabase.from(table).delete().eq(fk, id).eq("user_id", userId)
      : await supabase.from(table).insert({ [fk]: id, user_id: userId });
    if (error) {
      toast.error("Não foi possível registrar.");
      load();
    }
  }

  return { load, count, liked, toggle };
}
