"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";

type Stage = "intro" | "drumroll" | "count" | "reveal";

const SUSPENSE = ["Os votos foram contados…", "Ninguém sabia…", "Nem a Depy aguenta mais…", "E a Imola Suprema do Ano é…"];

export function Reveal({ title, winners, ranking }: { title: string; winners: string[]; ranking: { name: string; total: number }[] }) {
  const [stage, setStage] = useState<Stage>("intro");
  const [line, setLine] = useState(0);
  const [count, setCount] = useState(3);

  useEffect(() => {
    if (stage === "drumroll") {
      if (line < SUSPENSE.length - 1) {
        const t = setTimeout(() => setLine((l) => l + 1), 1600);
        return () => clearTimeout(t);
      }
      const t = setTimeout(() => setStage("count"), 1600);
      return () => clearTimeout(t);
    }
    if (stage === "count") {
      if (count > 0) {
        const t = setTimeout(() => setCount((c) => c - 1), 900);
        return () => clearTimeout(t);
      }
      setStage("reveal");
    }
    if (stage === "reveal" && winners.length) {
      const colors = ["#d4af37", "#f1d77a", "#ffffff", "#c0c0c8"];
      confetti({ particleCount: 180, spread: 100, origin: { y: 0.6 }, colors });
      const end = Date.now() + 3000;
      const frame = () => {
        confetti({ particleCount: 4, angle: 60, spread: 55, origin: { x: 0 }, colors });
        confetti({ particleCount: 4, angle: 120, spread: 55, origin: { x: 1 }, colors });
        if (Date.now() < end) requestAnimationFrame(frame);
      };
      frame();
    }
  }, [stage, line, count, winners.length]);

  return (
    <div className="flex min-h-[75vh] flex-col items-center justify-center text-center">
      <p className="mb-2 text-xs tracking-[0.4em] text-silver">{title.toUpperCase()}</p>

      {stage === "intro" && (
        <div className="space-y-6 animate-rise">
          <h1 className="font-display text-4xl font-extrabold sm:text-6xl"><span className="gold-text">O grande anúncio</span></h1>
          <p className="text-silver">Prepare o coração (e a taça). 🥂</p>
          <button className="btn-gold animate-pulseGold px-8 py-3 text-base" onClick={() => setStage("drumroll")}>Revelar a Imola do Ano</button>
        </div>
      )}

      {stage === "drumroll" && (
        <p key={line} className="font-display text-3xl text-gold-light animate-rise sm:text-5xl">🥁 {SUSPENSE[line]}</p>
      )}

      {stage === "count" && (
        <p key={count} className="font-display text-8xl text-gold animate-rise sm:text-9xl" aria-live="assertive">{count || "✨"}</p>
      )}

      {stage === "reveal" && (
        <div className="space-y-6 animate-rise" aria-live="polite">
          <div className="text-6xl" aria-hidden>👑</div>
          {winners.length ? (
            <>
              <h1 className="font-display text-5xl font-extrabold sm:text-7xl"><span className="gold-text">{winners.join(" & ")}</span></h1>
              <p className="text-lg">{winners.length > 1 ? "Empate supremo! " : ""}Parabéns, {winners.length > 1 ? "Imolas Supremas do Ano" : "Imola Suprema do Ano"}! 🎉</p>
              <div className="card mx-auto max-w-md border-gold/40 bg-gradient-to-br from-gold/15 to-transparent">
                <p className="text-sm text-silver">O prêmio é…</p>
                <p className="mt-1 font-display text-2xl text-gold-light">🎁 UM BRINDE MISTERIOSO DA DEPY!</p>
                <p className="mt-1 text-xs text-silver-dark">O conteúdo continua secreto até a entrega.</p>
              </div>
            </>
          ) : (
            <h1 className="font-display text-4xl text-gold-light">Nenhum voto foi registrado 🤷</h1>
          )}

          {ranking.length > 0 && (
            <details className="card mx-auto max-w-md text-left">
              <summary className="cursor-pointer text-sm text-silver">Ver contagem final (sem nomes de quem votou)</summary>
              <ol className="mt-3 space-y-1 text-sm">
                {ranking.map((r) => (
                  <li key={r.name} className="flex justify-between"><span>{r.name}</span><span className="text-gold-light">{r.total} voto(s)</span></li>
                ))}
              </ol>
            </details>
          )}
          <Link href="/imola-do-ano" className="btn-ghost">Voltar</Link>
        </div>
      )}
    </div>
  );
}
