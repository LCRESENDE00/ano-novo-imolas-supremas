import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api";
import { createAdminClient, createClient } from "@/lib/supabase/server";

const schema = z.object({
  name: z.string().trim().min(2, "Informe seu nome.").max(120),
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  invite: z.string().trim().max(100).optional().default(""),
});

/** Código de convite: o do painel admin tem prioridade; se nenhum estiver definido, a entrada é livre. */
async function inviteCode(admin: ReturnType<typeof createAdminClient>) {
  const { data } = await admin.from("admin_settings").select("value").eq("key", "invite_code").maybeSingle();
  return (data?.value || process.env.INVITE_CODE || "").trim();
}

// Entrada sem senha: valida o convite, cria a conta (se ainda não existir) e envia o link de acesso por e-mail.
// Com "Allow new users to sign up" desligado no Supabase, este é o ÚNICO caminho para entrar.
export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return jsonError(parsed.error.issues[0].message);
  const { name, email, invite } = parsed.data;

  const admin = createAdminClient();
  const code = await inviteCode(admin);
  if (code && invite.toLowerCase() !== code.toLowerCase()) {
    return jsonError("Código de convite inválido. Peça o código para a organização.", 403);
  }

  const { error: createError } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { full_name: name } });
  if (createError && !/already|registered|exists/i.test(createError.message)) {
    console.error(createError);
    return jsonError("Não foi possível criar seu acesso agora.", 500);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${request.nextUrl.origin}/auth/confirm` },
  });
  if (error) {
    const limited = /rate|security purposes|seconds/i.test(error.message);
    return jsonError(limited ? "Muitos pedidos seguidos. Espere um minuto e tente de novo." : "Não foi possível enviar o e-mail agora.", limited ? 429 : 500);
  }
  return NextResponse.json({ ok: true });
}
