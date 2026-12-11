import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, requireAdmin } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/server";

const schema = z.object({ role: z.enum(["participant", "admin"]) });

// Promove/rebaixa participante. O papel não pode ser alterado pelo próprio usuário (coluna protegida no banco).
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireAdmin();
  if ("error" in ctx) return ctx.error;
  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return jsonError("Papel inválido.");
  if (id === ctx.user.id && parsed.data.role !== "admin") return jsonError("Você não pode remover seu próprio acesso de admin.");

  const { error } = await createAdminClient().from("profiles").update({ role: parsed.data.role }).eq("id", id);
  if (error) return jsonError("Não foi possível alterar.", 500);
  return NextResponse.json({ ok: true });
}

// Remove a conta do participante (e tudo que ele cadastrou, em cascata).
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireAdmin();
  if ("error" in ctx) return ctx.error;
  const { id } = await params;
  if (id === ctx.user.id) return jsonError("Você não pode remover a própria conta por aqui.");
  const { error } = await createAdminClient().auth.admin.deleteUser(id);
  if (error) return jsonError("Não foi possível remover.", 500);
  return NextResponse.json({ ok: true });
}
