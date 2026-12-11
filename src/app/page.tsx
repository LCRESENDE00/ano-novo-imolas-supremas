import Link from "next/link";
import { redirect } from "next/navigation";
import { Wine, Users, Music, Camera, Lightbulb, Crown, Gift, Receipt, Sparkles } from "lucide-react";
import { getSessionProfile } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { Countdown } from "@/components/Countdown";
import { MusaGallery } from "@/components/MusaGallery";
import { brl, dateTime, partyDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Stats = {
  confirmed_people: number;
  total_people: number;
  raised_approved: number;
  raised_pending: number;
  cart_total: number;
  cart_items: number;
  participants: number;
};

const SHORTCUTS = [
  { href: "/bebidas", label: "Bebidas", desc: "Carrinho compartilhado", icon: Wine },
  { href: "/pagamentos", label: "Pagamentos", desc: "Seus comprovantes PIX", icon: Receipt },
  { href: "/convidados", label: "Convidados", desc: "Quem vai e quem leva quem", icon: Users },
  { href: "/musicas", label: "Músicas", desc: "Playlist colaborativa", icon: Music },
  { href: "/memorias", label: "Memórias", desc: "Fotos e vídeos", icon: Camera },
  { href: "/ideias", label: "Ideias", desc: "Sugestões para a festa", icon: Lightbulb },
  { href: "/imola-do-ano", label: "Imola do Ano", desc: "Votação secreta", icon: Crown },
  { href: "/brindes", label: "Brindes", desc: "Vote nos favoritos", icon: Gift },
];

export default async function Home() {
  const { supabase, profile } = await getSessionProfile();
  if (!profile) redirect("/login");

  const [{ data: stats }, { data: activity }, settings] = await Promise.all([
    supabase.rpc("dashboard_stats"),
    supabase.from("activity_log").select("id, message, created_at").order("created_at", { ascending: false }).limit(8),
    getSettings(supabase),
  ]);
  const s = (stats ?? {}) as Partial<Stats>;
  const musa = [settings.musa_image_1, settings.musa_image_2, settings.musa_image_3].filter(Boolean) as string[];

  const cards = [
    { label: "Convidados confirmados", value: String(s.confirmed_people ?? 0), hint: `${s.total_people ?? 0} na lista` },
    { label: "Arrecadado (aprovado)", value: brl(s.raised_approved), hint: `${brl(s.raised_pending)} aguardando confirmação` },
    { label: "Bebidas no carrinho", value: String(s.cart_items ?? 0), hint: `Total: ${brl(s.cart_total)}` },
    { label: "Participantes", value: String(s.participants ?? 0), hint: "com conta no site" },
  ];

  return (
    <div className="space-y-10">
      <section className="grid items-center gap-8 lg:grid-cols-[1.3fr_1fr]">
        <div className="animate-rise">
          <p className="text-xs tracking-[0.4em] text-silver">ANO NOVO DAS</p>
          <h1 className="font-display text-5xl font-extrabold leading-none sm:text-6xl">
            <span className="gold-text">IMOLAS SUPREMAS</span>
          </h1>
          <p className="mt-4 max-w-lg text-silver">
            Olá, {profile.full_name.split(" ")[0] || "Imola"}! Tudo da virada num lugar só: bebidas, convidados, músicas, memórias e a
            votação mais secreta do ano. 🥂
          </p>
          <div className="mt-6">
            <Countdown target={partyDate().toISOString()} />
          </div>
        </div>
        <MusaGallery images={musa} credit={settings.musa_credit ?? ""} isAdmin={profile.role === "admin"} />
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="card animate-rise">
            <p className="text-xs uppercase tracking-wider text-silver">{c.label}</p>
            <p className="mt-2 font-display text-2xl text-gold-light sm:text-3xl">{c.value}</p>
            <p className="mt-1 text-xs text-silver-dark">{c.hint}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="section-title mb-4">Atalhos</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SHORTCUTS.map(({ href, label, desc, icon: Icon }) => (
              <Link key={href} href={href} className="card card-hover flex flex-col gap-2 p-4">
                <Icon className="text-gold" size={22} />
                <span className="font-semibold">{label}</span>
                <span className="text-xs text-silver">{desc}</span>
              </Link>
            ))}
          </div>
        </div>
        <div>
          <h2 className="section-title mb-4">Últimas atualizações</h2>
          <div className="card space-y-3">
            {(activity ?? []).length === 0 && (
              <p className="flex items-center gap-2 text-sm text-silver">
                <Sparkles size={16} className="text-gold" /> Nada por aqui ainda. Seja a primeira pessoa a agitar!
              </p>
            )}
            {(activity ?? []).map((a) => (
              <div key={a.id} className="border-b border-white/5 pb-2 last:border-0">
                <p className="text-sm">{a.message}</p>
                <p className="text-[11px] text-silver-dark">{dateTime(a.created_at)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
