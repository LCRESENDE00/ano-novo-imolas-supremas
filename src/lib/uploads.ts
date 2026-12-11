import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { KIND_MIME, sniffFileKind, type FileKind } from "./filetype";

type Verified = { kind: FileKind; mime: string; size: number };

/**
 * Confere um arquivo já enviado ao Storage: pasta do usuário, tamanho real e tipo real (magic bytes).
 * Se algo estiver errado, apaga o arquivo e lança erro.
 */
export async function verifyUploadedObject(
  admin: SupabaseClient,
  opts: { bucket: string; path: string; userId: string; kinds: FileKind[]; maxBytes: (k: FileKind) => number },
): Promise<Verified> {
  const { bucket, path, userId, kinds, maxBytes } = opts;
  if (!path.startsWith(`${userId}/`) || path.includes("..")) throw new Error("Arquivo inválido.");

  const remove = () => admin.storage.from(bucket).remove([path]);

  const { data: signed, error } = await admin.storage.from(bucket).createSignedUrl(path, 60);
  if (error || !signed) throw new Error("Arquivo não encontrado. Envie novamente.");

  const res = await fetch(signed.signedUrl, { headers: { Range: "bytes=0-63" }, cache: "no-store" });
  if (!res.ok && res.status !== 206) throw new Error("Não foi possível ler o arquivo enviado.");
  const bytes = new Uint8Array(await res.arrayBuffer()).slice(0, 64);

  const range = res.headers.get("content-range"); // "bytes 0-63/12345"
  const size = range ? Number(range.split("/")[1]) : Number(res.headers.get("content-length") ?? 0);

  const kind = sniffFileKind(bytes);
  if (!kind || !kinds.includes(kind)) {
    await remove();
    throw new Error("Tipo de arquivo não permitido.");
  }
  if (!size || size > maxBytes(kind)) {
    await remove();
    throw new Error("Arquivo maior que o limite permitido.");
  }
  return { kind, mime: KIND_MIME[kind], size };
}
