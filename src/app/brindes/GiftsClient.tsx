"use client";
import { useEffect, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLikes } from "@/lib/useLikes";
import { LikeButton } from "@/components/LikeButton";
import { EmptyState } from "@/components/ui";

type Gift = { id: string; title: string; description: string; emoji: string; is_mystery: boolean };

export function GiftsClient({ gifts, userId }: { gifts: Gift[]; userId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const votes = useLikes(supabase, "gift_votes", "gift_id", userId);

  useEffect(() => {
    votes.load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  if (!gifts.length) return <EmptyState>Nenhum brinde cadastrado. Rode o arquivo supabase/seed.sql.</EmptyState>;

  const max = Math.max(1, ...gifts.map((g) => votes.count(g.id)));

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {gifts.map((g) => (
        <article key={g.id} className={`card card-hover flex flex-col gap-3 ${g.is_mystery ? "border-gold/50 bg-gradient-to-br from-gold/15 to-night-800" : ""}`}>
          <div
            className={`flex h-32 items-center justify-center rounded-xl text-6xl ${g.is_mystery ? "bg-night animate-pulseGold" : "bg-gradient-to-br from-night-600 to-night-700"}`}
            role="img"
            aria-label={`Ilustração: ${g.title}`}
          >
            {g.is_mystery ? "❓" : g.emoji}
          </div>
          <h2 className="font-display text-xl text-gold-light">{g.title}</h2>
          <p className="flex-1 text-sm text-silver">{g.description}</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-night-700" aria-hidden>
            <div className="h-full bg-gradient-to-r from-gold-dark to-gold-light transition-all" style={{ width: `${(votes.count(g.id) / max) * 100}%` }} />
          </div>
          <div className="flex justify-end">
            <LikeButton liked={votes.liked(g.id)} count={votes.count(g.id)} onToggle={() => votes.toggle(g.id)} label="Votar" />
          </div>
        </article>
      ))}
    </div>
  );
}
