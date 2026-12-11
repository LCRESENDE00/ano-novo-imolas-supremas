import { NextResponse, type NextRequest } from "next/server";
import { jsonError, requireUser } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/server";

// Abre o comprovante (link assinado válido por 2 minutos). Só o dono ou o admin.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireUser();
  if ("error" in ctx) return ctx.error;
  const { id } = await params;

  // A consulta com a sessão do usuário respeita RLS: só retorna se for dono ou admin.
  const { data: c } = await ctx.supabase.from("contributions").select("receipt_path").eq("id", id).maybeSingle();
  if (!c) return jsonError("Comprovante não encontrado.", 404);

  const { data, error } = await createAdminClient().storage.from("receipts").createSignedUrl(c.receipt_path, 120);
  if (error || !data) return jsonError("Não foi possível abrir o comprovante.", 500);
  return NextResponse.redirect(data.signedUrl);
}
