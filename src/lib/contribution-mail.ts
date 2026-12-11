import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { contributionStatusEmail, sendEmail } from "./email";

/** Envia ao participante o resumo da contribuição (produtos, valor, data e status). */
export async function sendContributionSummary(admin: SupabaseClient, contributionId: string) {
  const { data: c } = await admin.from("contributions").select("*").eq("id", contributionId).single();
  if (!c) throw new Error("Contribuição não encontrada.");
  const [{ data: items }, { data: profile }] = await Promise.all([
    admin.from("contribution_items").select("drink_name, quantity, unit_price").eq("contribution_id", contributionId),
    admin.from("profiles").select("notification_email").eq("id", c.user_id).single(),
  ]);
  const to = profile?.notification_email || c.email;
  const mail = contributionStatusEmail(
    c,
    (items ?? []).map((i) => ({ ...i, unit_price: Number(i.unit_price) })),
  );
  return sendEmail(admin, { to: [to], ...mail, kind: `contribuicao_${c.status}` });
}
