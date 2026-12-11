"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ExternalLink, Music, Plus, Trash2, Disc3, ListMusic } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { songSchema, firstError } from "@/lib/validation";
import { detectPlatform } from "@/lib/utils";
import { useLikes } from "@/lib/useLikes";
import { LikeButton } from "@/components/LikeButton";
import { EmptyState, Spinner } from "@/components/ui";

type Song = { id: string; title: string; artist: string | null; url: string | null; kind: "musica" | "playlist" | "set"; user_id: string; author_name: string | null };

const KINDS = [
  { value: "musica", label: "Música", icon: Music },
  { value: "playlist", label: "Playlist", icon: ListMusic },
  { value: "set", label: "Set de DJ", icon: Disc3 },
] as const;

export function SongsClient({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const likes = useLikes(supabase, "song_likes", "song_id", userId);
  const [songs, setSongs] = useState<Song[] | null>(null);
  const [filter, setFilter] = useState<"todas" | Song["kind"]>("todas");
  const [form, setForm] = useState({ title: "", artist: "", url: "", kind: "musica" as Song["kind"] });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("songs").select("*").order("created_at", { ascending: false });
    if (error) toast.error("Erro ao carregar músicas.");
    setSongs((data as Song[]) ?? []);
    likes.load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const p = songSchema.safeParse(form);
    if (!p.success) return toast.error(firstError(p.error));
    setSaving(true);
    const { error } = await supabase.from("songs").insert({ title: p.data.title, artist: p.data.artist || null, url: p.data.url || null, kind: p.data.kind, user_id: userId });
    setSaving(false);
    if (error) return toast.error("Não foi possível adicionar.");
    toast.success("Sugestão adicionada! 🎶");
    setForm({ title: "", artist: "", url: "", kind: form.kind });
    load();
  }

  async function remove(s: Song) {
    if (!confirm(`Remover "${s.title}"?`)) return;
    const { error } = await supabase.from("songs").delete().eq("id", s.id);
    if (error) return toast.error("Não foi possível remover.");
    load();
  }

  const ranked = (songs ?? [])
    .filter((s) => filter === "todas" || s.kind === filter)
    .sort((a, b) => likes.count(b.id) - likes.count(a.id));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
      <form onSubmit={add} className="card h-fit space-y-4">
        <h2 className="section-title text-xl">Sugerir</h2>
        <div className="grid grid-cols-3 gap-1 rounded-full bg-night-700 p-1 text-xs" role="radiogroup" aria-label="Tipo">
          {KINDS.map((k) => (
            <button type="button" key={k.value} role="radio" aria-checked={form.kind === k.value} onClick={() => setForm({ ...form, kind: k.value })} className={`rounded-full py-2 ${form.kind === k.value ? "bg-gold font-semibold text-night" : "text-silver"}`}>
              {k.label}
            </button>
          ))}
        </div>
        <div>
          <label className="label" htmlFor="s-title">{form.kind === "musica" ? "Música" : form.kind === "playlist" ? "Nome da playlist" : "Nome do set"}</label>
          <input id="s-title" className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        </div>
        <div>
          <label className="label" htmlFor="s-artist">{form.kind === "set" ? "DJ" : "Artista"}</label>
          <input id="s-artist" className="input" value={form.artist} onChange={(e) => setForm({ ...form, artist: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="s-url">Link (Spotify, YouTube ou SoundCloud)</label>
          <input id="s-url" type="url" className="input" placeholder="https://open.spotify.com/…" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
        </div>
        <button className="btn-gold w-full" disabled={saving}>{saving ? <Spinner /> : <Plus size={16} />} Adicionar</button>
      </form>

      <section className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(["todas", "musica", "playlist", "set"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`badge px-3 py-1 ${filter === f ? "border-gold text-gold-light" : "border-white/10 text-silver"}`}>
              {f === "todas" ? "Ranking geral" : KINDS.find((k) => k.value === f)!.label}
            </button>
          ))}
        </div>
        {songs === null && <div className="card flex justify-center"><Spinner className="text-gold" /></div>}
        {songs?.length === 0 && <EmptyState>Nenhuma sugestão ainda. Solta o hit! 🎧</EmptyState>}
        <ol className="space-y-2">
          {ranked.map((s, i) => {
            const Icon = KINDS.find((k) => k.value === s.kind)!.icon;
            const platform = detectPlatform(s.url);
            return (
              <li key={s.id} className="card flex items-center gap-3 p-4">
                <span className="w-6 text-center font-display text-lg text-gold">{i + 1}</span>
                <Icon size={18} className="shrink-0 text-silver" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{s.title}</p>
                  <p className="truncate text-xs text-silver">{s.artist || "—"} · sugerido por {s.author_name}</p>
                </div>
                {s.url && (
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="hidden items-center gap-1 text-xs text-gold-light hover:underline sm:inline-flex">
                    {platform} <ExternalLink size={12} />
                  </a>
                )}
                <LikeButton liked={likes.liked(s.id)} count={likes.count(s.id)} onToggle={() => likes.toggle(s.id)} />
                {(s.user_id === userId || isAdmin) && (
                  <button onClick={() => remove(s)} className="text-silver hover:text-red-300" aria-label={`Remover ${s.title}`}><Trash2 size={16} /></button>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
