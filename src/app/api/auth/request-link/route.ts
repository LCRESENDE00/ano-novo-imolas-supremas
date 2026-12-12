import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api";
import { createAdminClient, createClient } from "@/lib/supabase/server";

const schema = z.object({
  name: z.string().trim().min(2, "Informe seu nome.").max(120),
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  invite: z.string().trim().max(100).optional().default(""),
});

/** Código de convite: o do painel admin tem prioridade sobre a variável INVITE_CODE. */
async function inviteCode(admin: ReturnType<typeof createAdminClient>) {
  const { data } = await admin.from("admin_settings").select("value").eq("key", "invite_code").maybeSingle();
  return (data?.value || process.env.INVITE_CODE || "").trim();
}

// Entrada sem senha: valida o convite e cria a conta (se ainda não existir). Depois:
// - COM código de convite definido: quem acerta o código entra na hora, sem e-mail. O código é a única prova,
//   então administradores continuam entrando só por link no e-mail (o código sozinho não abre o painel).
// - SEM código definido: todos entram por link no e-mail, que prova quem é a pessoa.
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
  const { data: profile } = await admin.from("profiles").select("role").eq("email", email).maybeSingle();

  if (code && profile?.role !== "admin") {
    // Gera o mesmo token do link mágico e já o confirma aqui: a sessão é criada sem enviar e-mail.
    const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = link?.properties?.hashed_token;
    const { error: enterError } = tokenHash
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" })
      : { error: linkError ?? new Error("Token de acesso não gerado.") };
    if (enterError) {
      console.error(enterError);
      return jsonError("Não foi possível liberar seu acesso agora.", 500);
    }
    return NextResponse.json({ ok: true, mode: "entered" });
  }

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${request.nextUrl.origin}/auth/confirm` },
  });
  if (error) {
    const limited = /rate|security purposes|seconds/i.test(error.message);
    return jsonError(limited ? "Muitos pedidos seguidos. Espere um minuto e tente de novo." : "Não foi possível enviar o e-mail agora.", limited ? 429 : 500);
  }
  return NextResponse.json({ ok: true, mode: "link" });
}
