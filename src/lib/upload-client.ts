"use client";
import type { SupabaseClient } from "@supabase/supabase-js";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};

/** Envia o arquivo para <bucket>/<userId>/<uuid>.<ext>. Validação prévia de tipo e tamanho no navegador. */
export async function uploadToBucket(
  supabase: SupabaseClient,
  bucket: "receipts" | "memories" | "public-images",
  file: File,
  allowed: string[],
  maxBytes: number,
) {
  if (!allowed.includes(file.type)) throw new Error("Formato não permitido.");
  if (file.size > maxBytes) throw new Error(`Arquivo muito grande (máx. ${Math.round(maxBytes / 1024 / 1024)} MB).`);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Faça login novamente.");
  const path = `${user.id}/${crypto.randomUUID()}.${EXT[file.type] ?? "bin"}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}

export function publicImageUrl(supabase: SupabaseClient, path: string) {
  return supabase.storage.from("public-images").getPublicUrl(path).data.publicUrl;
}
