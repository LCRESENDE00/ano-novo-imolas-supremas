import { NextResponse, type NextRequest } from "next/server";
import { jsonError, requireUser } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/server";
import { memorySchema, firstError } from "@/lib/validation";
import { verifyUploadedObject } from "@/lib/uploads";
import { LIMITS, MEMORY_KINDS, isVideo } from "@/lib/filetype";

// Registra uma foto/vídeo já enviado ao Storage, depois de conferir tipo real e tamanho.
export async function POST(request: NextRequest) {
  const ctx = await requireUser();
  if ("error" in ctx) return ctx.error;

  const parsed = memorySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return jsonError(firstError(parsed.error));

  const admin = createAdminClient();
  let file;
  try {
    file = await verifyUploadedObject(admin, {
      bucket: "memories",
      path: parsed.data.path,
      userId: ctx.user.id,
      kinds: MEMORY_KINDS,
      maxBytes: (k) => (isVideo(k) ? LIMITS.memoryVideo : LIMITS.memoryImage),
    });
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : "Arquivo inválido.");
  }

  const { data, error } = await admin
    .from("memories")
    .insert({
      user_id: ctx.user.id,
      caption: parsed.data.caption || null,
      media_path: parsed.data.path,
      media_type: isVideo(file.kind) ? "video" : "image",
      mime: file.mime,
      size_bytes: file.size,
    })
    .select("id")
    .single();
  if (error) return jsonError("Não foi possível publicar.", 500);
  return NextResponse.json({ id: data.id });
}
