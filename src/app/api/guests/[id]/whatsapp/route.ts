import { NextResponse, type NextRequest } from "next/server";
import { jsonError, requireUser } from "@/lib/api";

// Abre a conversa no WhatsApp sem expor o número na página. RLS garante: só quem cadastrou ou o admin.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireUser();
  if ("error" in ctx) return ctx.error;
  const { id } = await params;

  const { data } = await ctx.supabase.from("guest_contacts").select("phone").eq("guest_id", id).maybeSingle();
  if (!data?.phone) return jsonError("Telefone indisponível.", 404);

  const text = encodeURIComponent("Oi! Aqui é da organização do Ano Novo das Imolas Supremas 🥂");
  return NextResponse.redirect(`https://wa.me/${data.phone}?text=${text}`);
}
