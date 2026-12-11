import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText } from "lucide-react";
import { getSessionProfile } from "@/lib/supabase/server";
import { EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { brl, dateTime } from "@/lib/utils";
import { ResendEmailButton } from "./ResendEmailButton";

export const dynamic = "force-dynamic";

export default async function PagamentosPage() {
  const { supabase, profile } = await getSessionProfile();
  if (!profile) redirect("/login");

  const { data: contributions } = await supabase
    .from("contributions")
    .select("id, amount, status, created_at, admin_note, contribution_items(drink_name, quantity)")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });

  return (
    <>
      <PageHeader title="Meus pagamentos" emoji="🧾" subtitle="Histórico dos seus comprovantes PIX e o status de cada um." />
      <div className="mb-6 flex flex-wrap gap-3">
        <Link href="/bebidas" className="btn-gold">Nova contribuição</Link>
        <Link href="/perfil" className="btn-ghost">E-mail para confirmações: {profile.notification_email || "não cadastrado"}</Link>
      </div>
      {!contributions?.length && <EmptyState>Você ainda não enviou nenhum comprovante.</EmptyState>}
      <div className="space-y-3">
        {contributions?.map((c) => (
          <div key={c.id} className="card flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <span className="font-display text-xl text-gold-light">{brl(c.amount)}</span>
                <StatusBadge status={c.status} />
              </div>
              <p className="text-xs text-silver">Enviado em {dateTime(c.created_at)}</p>
              {c.contribution_items?.length ? (
                <p className="text-sm">{c.contribution_items.map((i) => `${i.quantity}x ${i.drink_name}`).join(" · ")}</p>
              ) : (
                <p className="text-sm text-silver">Contribuição geral</p>
              )}
              {c.admin_note && <p className="text-xs text-silver">Obs. da organização: {c.admin_note}</p>}
            </div>
            <div className="flex gap-2">
              <a href={`/api/contributions/${c.id}/receipt`} target="_blank" rel="noopener noreferrer" className="btn-ghost"><FileText size={14} /> Comprovante</a>
              <ResendEmailButton id={c.id} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
