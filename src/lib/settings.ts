import type { SupabaseClient } from "@supabase/supabase-js";

export type Settings = Record<string, string>;

export async function getSettings(supabase: SupabaseClient): Promise<Settings> {
  const { data } = await supabase.from("app_settings").select("key, value");
  return Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
}
