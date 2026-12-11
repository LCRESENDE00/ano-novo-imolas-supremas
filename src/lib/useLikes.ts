"use client";
import { useCallback, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";

type LikeRow = Record<string, string>;

const PAGE = 1000; // limite padrão de linhas por resposta do Supabase

/** Busca todas as linhas de uma consulta, página por página (o Supabase devolve no máximo 1000 por vez). */
export async function fetchAll<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...(data ?? []));
    if (!data || data.length < PAGE) return all;
  }
}

/** Curtidas genéricas: tabela (ex.: song_likes) com colunas <fk> e user_id. */
export function useLikes(supabase: SupabaseClient, table: string, fk: string, userId: string) {
  const [rows, setRows] = useState<LikeRow[]>([]);

  const load = useCallback(async () => {
    try {
      setRows(
        await fetchAll<LikeRow>(
          (from, to) =>
            supabase.from(table).select(`${fk}, user_id`).order(fk).order("user_id").range(from, to) as unknown as PromiseLike<{ data: LikeRow[] | null; error: unknown }>,
        ),
      );
    } catch {
      toast.error("Erro ao carregar curtidas.");
    }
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
