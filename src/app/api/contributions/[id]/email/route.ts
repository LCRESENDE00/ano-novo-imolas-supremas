import { NextResponse, type NextRequest } from "next/server";
import { jsonError, requireUser } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/server";
import { sendContributionSummary } from "@/lib/contribution-mail";

// Reenvia o e-mail de confirmação da contribuição para o participante (dono ou admin).
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireUser();
  if ("error" in ctx) return ctx.error;
  const { id } = await params;

  const { data: c } = await ctx.supabase.from("contributions").select("id").eq("id", id).maybeSingle();
  if (!c) return jsonError("Contribuição não encontrada.", 404);

  try {
    const result = await sendContributionSummary(createAdminClient(), id);
    if (result.status === "enviado") return NextResponse.json({ ok: true });
    return jsonError(
      result.status === "nao_configurado" ? "O envio de e-mails ainda não foi configurado pela organização." : "Falha ao enviar o e-mail.",
      503,
    );
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : "Erro ao enviar.", 500);
  }
}
