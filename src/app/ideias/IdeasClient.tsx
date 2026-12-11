"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Send, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ideaSchema, firstError } from "@/lib/validation";
import { useLikes } from "@/lib/useLikes";
import { LikeButton } from "@/components/LikeButton";
import { EmptyState, Spinner, StatusBadge } from "@/components/ui";

export const IDEA_CATEGORIES = [
  { value: "melhoria", label: "Melhorias", emoji: "✨" },
  { value: "decoracao", label: "Decoração", emoji: "🎊" },
  { value: "bebidas", label: "Bebidas", emoji: "🍸" },
  { value: "comidas", label: "Comidas", emoji: "🍤" },
  { value: "brincadeiras", label: "Brincadeiras", emoji: "🎲" },
  { value: "atividades", label: "Atividades", emoji: "💃" },
  { value: "outras", label: "Outras", emoji: "💭" },
] as const;

export const IDEA_STATUSES = ["recebida", "em_analise", "aprovada", "recusada"] as const;

type Idea = { id: string; category: string; title: string; description: string | null; status: string; user_id: string; author_name: string | null; created_at: string };

export function IdeasClient({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const likes = useLikes(supabase, "idea_likes", "idea_id", userId);
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [cat, setCat] = useState<string>("todas");
  const [form, setForm] = useState({ category: "melhoria", title: "", description: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("ideas").select("*").order("created_at", { ascending: false });
    if (error) toast.error("Erro ao carregar ideias.");
    setIdeas((data as Idea[]) ?? []);
    likes.load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const p = ideaSchema.safeParse(form);
    if (!p.success) return toast.error(firstError(p.error));
    setSaving(true);
    const { error } = await supabase.from("ideas").insert({ ...p.data, description: p.data.description || null, user_id: userId });
    setSaving(false);
    if (error) return toast.error("Não foi possível enviar.");
    toast.success("Ideia enviada! 💡");
    setForm({ category: form.category, title: "", description: "" });
    load();
  }

  async function setStatus(idea: Idea, status: string) {
    const { error } = await supabase.from("ideas").update({ status }).eq("id", idea.id);
    if (error) return toast.error("Não foi possível alterar o status.");
    toast.success("Status atualizado.");
    load();
  }

  async function remove(idea: Idea) {
    if (!confirm("Remover esta ideia?")) return;
    const { error } = await supabase.from("ideas").delete().eq("id", idea.id);
    if (error) return toast.error("Não foi possível remover.");
    load();
  }

  const list = (ideas ?? []).filter((i) => cat === "todas" || i.category === cat).sort((a, b) => likes.count(b.id) - likes.count(a.id));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
      <form onSubmit={send} className="card h-fit space-y-4">
        <h2 className="section-title text-xl">Nova ideia</h2>
        <div>
          <label className="label" htmlFor="i-cat">Categoria</label>
          <select id="i-cat" className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {IDEA_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.emoji} {c.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="i-title">Título</label>
          <input id="i-title" className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={3} />
        </div>
        <div>
          <label className="label" htmlFor="i-desc">Detalhes</label>
          <textarea id="i-desc" className="input min-h-28" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={1000} />
        </div>
        <button className="btn-gold w-full" disabled={saving}>{saving ? <Spinner /> : <Send size={16} />} Enviar ideia</button>
      </form>

      <section className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setCat("todas")} className={`badge px-3 py-1 ${cat === "todas" ? "border-gold text-gold-light" : "border-white/10 text-silver"}`}>Todas</button>
          {IDEA_CATEGORIES.map((c) => (
            <button key={c.value} onClick={() => setCat(c.value)} className={`badge px-3 py-1 ${cat === c.value ? "border-gold text-gold-light" : "border-white/10 text-silver"}`}>{c.emoji} {c.label}</button>
          ))}
        </div>
        {ideas === null && <div className="card flex justify-center"><Spinner className="text-gold" /></div>}
        {ideas?.length === 0 && <EmptyState>Nenhuma ideia ainda. A primeira genialidade pode ser sua!</EmptyState>}
        <ul className="space-y-3">
          {list.map((i) => {
            const c = IDEA_CATEGORIES.find((x) => x.value === i.category);
            return (
              <li key={i.id} className="card space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-silver">{c?.emoji} {c?.label}</span>
                  <StatusBadge status={i.status} />
                </div>
                <p className="font-semibold">{i.title}</p>
                {i.description && <p className="whitespace-pre-line text-sm text-silver">{i.description}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-silver-dark">por {i.author_name}</span>
                  <div className="flex items-center gap-2">
                    {isAdmin && (
                      <select className="input w-auto py-1 text-xs" value={i.status} onChange={(e) => setStatus(i, e.target.value)} aria-label="Status da ideia">
                        <option value="recebida">Recebida</option>
                        <option value="em_analise">Em análise</option>
                        <option value="aprovada">Aprovada</option>
                        <option value="recusada">Recusada</option>
                      </select>
                    )}
                    <LikeButton liked={likes.liked(i.id)} count={likes.count(i.id)} onToggle={() => likes.toggle(i.id)} />
                    {(i.user_id === userId || isAdmin) && (
                      <button onClick={() => remove(i)} className="text-silver hover:text-red-300" aria-label="Remover ideia"><Trash2 size={16} /></button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
