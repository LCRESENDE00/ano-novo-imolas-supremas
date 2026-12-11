import "server-only";
import { NextResponse } from "next/server";
import { getSessionProfile } from "./supabase/server";

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** Retorna o usuário logado ou uma resposta 401. */
export async function requireUser() {
  const ctx = await getSessionProfile();
  if (!ctx.user || !ctx.profile) return { error: jsonError("Faça login para continuar.", 401) } as const;
  return { ...ctx, user: ctx.user, profile: ctx.profile } as const;
}

export async function requireAdmin() {
  const ctx = await requireUser();
  if ("error" in ctx) return ctx;
  if (ctx.profile.role !== "admin") return { error: jsonError("Acesso restrito ao administrador.", 403) } as const;
  return ctx;
}
