import { NextResponse, type NextRequest } from "next/server";
import { jsonError, requireAdmin } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/server";
import { contributionReviewSchema, firstError } from "@/lib/validation";
import { sendContributionSummary } from "@/lib/contribution-mail";

// Aprovar ou rejeitar um pagamento. Envia o e-mail de confirmação ao participante.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireAdmin();
  if ("error" in ctx) return ctx.error;
  const { id } = await params;

  const parsed = contributionReviewSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return jsonError(firstError(parsed.error));

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("contributions")
    .update({ status: parsed.data.status, admin_note: parsed.data.note || null, reviewed_at: new Date().toISOString(), reviewed_by: ctx.user.id })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) return jsonError("Contribuição não encontrada.", 404);

  const email = await sendContributionSummary(admin, id).catch(() => ({ status: "falhou" as const }));
  return NextResponse.json({ ok: true, email: email.status });
}
