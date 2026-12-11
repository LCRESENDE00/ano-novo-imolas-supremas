import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock, Trophy } from "lucide-react";
import { getSessionProfile } from "@/lib/supabase/server";
import { EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { VoteForm } from "./VoteForm";

export const dynamic = "force-dynamic";

export default async function ImolaDoAnoPage() {
  const { supabase, profile } = await getSessionProfile();
  if (!profile) redirect("/login");

  const [{ data: polls }, { data: myBallots }] = await Promise.all([
    supabase.from("polls").select("id, title, description, status, poll_candidates(id, name)").order("created_at"),
    supabase.from("ballots").select("poll_id").eq("user_id", profile.id),
  ]);
  const voted = new Set((myBallots ?? []).map((b) => b.poll_id));
  const turnouts = await Promise.all((polls ?? []).map((p) => supabase.rpc("poll_turnout", { p_poll: p.id })));

  return (
    <>
      <PageHeader title="Imola do Ano" emoji="👑" subtitle="Votação secreta: um voto por pessoa, ninguém vê em quem você votou e não existe parcial. Só a organização encerra — e aí o grande vencedor é revelado." />
      <div className="card mb-6 flex items-center gap-3 border-gold/30 bg-gradient-to-r from-gold/10 to-transparent">
        <span className="text-3xl" aria-hidden>🎁</span>
        <p className="text-sm">A pessoa vencedora leva <b className="text-gold-light">UM BRINDE MISTERIOSO DA DEPY!</b> O que é? Segredo absoluto. 🤫</p>
      </div>

      {!polls?.length && <EmptyState>Nenhuma votação criada ainda.</EmptyState>}
      <div className="grid gap-6 md:grid-cols-2">
        {polls?.map((p, i) => (
          <section key={p.id} className="card space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="section-title">{p.title}</h2>
              <StatusBadge status={p.status} />
            </div>
            {p.description && <p className="text-sm text-silver">{p.description}</p>}
            <p className="flex items-center gap-2 text-xs text-silver-dark"><Lock size={12} /> {turnouts[i].data ?? 0} voto(s) registrados · resultado oculto até o encerramento</p>

            {p.status === "encerrada" ? (
              <Link href={`/imola-do-ano/resultado/${p.id}`} className="btn-gold w-full animate-pulseGold"><Trophy size={16} /> Ver o grande anúncio</Link>
            ) : voted.has(p.id) ? (
              <p className="rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-300">✅ Seu voto foi registrado em segredo. Agora é esperar a revelação!</p>
            ) : p.poll_candidates?.length ? (
              <VoteForm pollId={p.id} candidates={p.poll_candidates} />
            ) : (
              <p className="text-sm text-silver">A organização ainda está cadastrando os candidatos.</p>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
