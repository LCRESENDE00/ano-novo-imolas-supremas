"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Crown } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Spinner } from "@/components/ui";

export function VoteForm({ pollId, candidates }: { pollId: string; candidates: { id: string; name: string }[] }) {
  const router = useRouter();
  const [choice, setChoice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function vote() {
    if (!choice) return toast.error("Escolha uma pessoa.");
    const name = candidates.find((c) => c.id === choice)?.name;
    if (!confirm(`Confirmar voto secreto em ${name}? Não dá para mudar depois.`)) return;
    setLoading(true);
    const { error } = await createClient().rpc("cast_vote", { p_poll: pollId, p_candidate: choice });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Voto registrado em segredo! 🤫");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Candidatos">
        {candidates.map((c) => (
          <button
            key={c.id}
            role="radio"
            aria-checked={choice === c.id}
            onClick={() => setChoice(c.id)}
            className={`rounded-xl border px-3 py-3 text-sm transition ${choice === c.id ? "border-gold bg-gold/15 text-gold-light" : "border-white/10 hover:border-gold/40"}`}
          >
            {c.name}
          </button>
        ))}
      </div>
      <button className="btn-gold w-full" onClick={vote} disabled={loading || !choice}>
        {loading ? <Spinner /> : <Crown size={16} />} Votar em segredo
      </button>
    </div>
  );
}
