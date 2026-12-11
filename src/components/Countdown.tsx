"use client";
import { useEffect, useState } from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { dias: Math.floor(s / 86400), horas: Math.floor((s % 86400) / 3600), min: Math.floor((s % 3600) / 60), seg: s % 60 };
}

export function Countdown({ target }: { target: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const diff = now === null ? null : new Date(target).getTime() - now;
  if (diff !== null && diff <= 0) {
    return <p className="font-display text-3xl gold-text sm:text-4xl">Feliz Ano Novo, Imolas! 🎆</p>;
  }
  const p = diff === null ? null : parts(diff);

  return (
    <div className="flex gap-3 sm:gap-4" role="timer" aria-label="Contagem regressiva para o Ano Novo">
      {(["dias", "horas", "min", "seg"] as const).map((k) => (
        <div key={k} className="min-w-[64px] rounded-2xl border border-gold/30 bg-night-800/80 px-3 py-3 text-center sm:min-w-[84px]">
          <div className="font-display text-3xl tabular-nums text-gold-light sm:text-4xl">
            {p ? String(p[k]).padStart(2, "0") : "--"}
          </div>
          <div className="text-[10px] uppercase tracking-widest text-silver">{k}</div>
        </div>
      ))}
    </div>
  );
}
