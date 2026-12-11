import { notFound, redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { Reveal } from "./Reveal";

export const dynamic = "force-dynamic";

export default async function ResultadoPage({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, profile } = await getSessionProfile();
  if (!profile) redirect("/login");
  const { id } = await params;

  const { data: poll } = await supabase.from("polls").select("id, title, status").eq("id", id).maybeSingle();
  if (!poll) notFound();
  if (poll.status !== "encerrada") redirect("/imola-do-ano");

  const { data: results, error } = await supabase.rpc("poll_results", { p_poll: id });
  if (error) redirect("/imola-do-ano");

  const rows = (results ?? []) as { candidate_id: string; name: string; total: number }[];
  const top = rows.length ? Number(rows[0].total) : 0;
  const winners = top > 0 ? rows.filter((r) => Number(r.total) === top).map((r) => r.name) : [];

  return <Reveal title={poll.title} winners={winners} ranking={rows.map((r) => ({ name: r.name, total: Number(r.total) }))} />;
}
