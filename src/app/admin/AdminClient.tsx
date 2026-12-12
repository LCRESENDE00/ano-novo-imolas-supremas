"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Eye, EyeOff, FileText, Plus, Trash2, Trophy, X, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { publicImageUrl, uploadToBucket } from "@/lib/upload-client";
import { LIMITS } from "@/lib/filetype";
import { brl, cn, dateTime } from "@/lib/utils";
import { Spinner, StatusBadge } from "@/components/ui";
import type { Memory } from "@/lib/memories";

type Contribution = {
  id: string; full_name: string; email: string; whatsapp: string; amount: number; status: string; admin_note: string | null; created_at: string;
  contribution_items: { drink_name: string; quantity: number; unit_price: number }[];
};
type Participant = { id: string; full_name: string; email: string | null; notification_email: string | null; role: string; created_at: string };
type Poll = { id: string; title: string; description: string | null; status: string; closed_at: string | null; turnout: number; poll_candidates: { id: string; name: string }[] };
type Idea = { id: string; category: string; title: string; status: string; author_name: string | null; created_at: string };
type EmailLog = { id: number; to_email: string; subject: string; kind: string; status: string; error: string | null; created_at: string };

type Props = {
  me: string;
  contributions: Contribution[];
  participants: Participant[];
  polls: Poll[];
  ideas: Idea[];
  emailLog: EmailLog[];
  notificationEmails: string;
  inviteCode: string;
  envInviteSet: boolean;
  envNotificationEmails: string;
  emailConfigured: boolean;
  settings: Record<string, string>;
  memories: Memory[];
  stats: Record<string, number>;
};

const TABS = ["Pagamentos", "Participantes", "Votações", "Memórias", "Ideias", "Lojas e PIX", "Site", "Acesso", "E-mails"] as const;
type Tab = (typeof TABS)[number];

export function AdminClient(props: Props) {
  const [tab, setTab] = useState<Tab>("Pagamentos");
  const pending = props.contributions.filter((c) => c.status === "pendente").length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Arrecadado (aprovado)" value={brl(props.stats.raised_approved)} />
        <Stat label="Aguardando confirmação" value={brl(props.stats.raised_pending)} />
        <Stat label="Total do carrinho" value={brl(props.stats.cart_total)} />
        <Stat label="Confirmados" value={String(props.stats.confirmed_people ?? 0)} />
      </div>

      <div className="flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("badge px-3 py-1.5", tab === t ? "border-gold bg-gold/15 text-gold-light" : "border-white/10 text-silver")}>
            {t} {t === "Pagamentos" && pending > 0 && <span className="rounded-full bg-amber-400 px-1.5 text-[10px] text-night">{pending}</span>}
          </button>
        ))}
        <Link href="/convidados" className="badge border-white/10 px-3 py-1.5 text-silver">Convidados ↗</Link>
        <Link href="/bebidas" className="badge border-white/10 px-3 py-1.5 text-silver">Bebidas / carrinho ↗</Link>
      </div>

      {tab === "Pagamentos" && <Payments contributions={props.contributions} />}
      {tab === "Participantes" && <Participants participants={props.participants} me={props.me} />}
      {tab === "Votações" && <Polls polls={props.polls} />}
      {tab === "Memórias" && <Moderation memories={props.memories} />}
      {tab === "Ideias" && <Ideas ideas={props.ideas} />}
      {tab === "Lojas e PIX" && <StoreSettings settings={props.settings} />}
      {tab === "Site" && <SiteSettings settings={props.settings} />}
      {tab === "Acesso" && <Access value={props.inviteCode} envSet={props.envInviteSet} />}
      {tab === "E-mails" &&<Emails log={props.emailLog} value={props.notificationEmails} envValue={props.envNotificationEmails} configured={props.emailConfigured} />}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs uppercase tracking-wider text-silver">{label}</p>
      <p className="mt-1 font-display text-2xl text-gold-light">{value}</p>
    </div>
  );
}

// ───────────── Pagamentos ─────────────
function Payments({ contributions }: { contributions: Contribution[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState("pendente");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  async function review(id: string, status: "aprovado" | "rejeitado") {
    setBusy(id);
    const res = await fetch(`/api/admin/contributions/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, note: notes[id] }) });
    const body = await res.json();
    setBusy(null);
    if (!res.ok) return toast.error(body.error);
    const mail = body.email === "enviado" ? "E-mail enviado ao participante." : body.email === "nao_configurado" ? "E-mail não enviado: envio de e-mails não configurado." : "Falha ao enviar o e-mail.";
    toast.success(`Pagamento ${status}. ${mail}`);
    router.refresh();
  }

  const list = contributions.filter((c) => filter === "todos" || c.status === filter);
  return (
    <section className="space-y-3">
      <div className="flex gap-2">
        {["pendente", "aprovado", "rejeitado", "todos"].map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={cn("badge px-3 py-1", filter === f ? "border-gold text-gold-light" : "border-white/10 text-silver")}>{f}</button>
        ))}
      </div>
      {list.length === 0 && <p className="card text-sm text-silver">Nada por aqui.</p>}
      {list.map((c) => (
        <div key={c.id} className="card space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold">{c.full_name} <span className="font-display text-lg text-gold-light">{brl(c.amount)}</span></p>
              <p className="text-xs text-silver">{c.email} · +{c.whatsapp} · {dateTime(c.created_at)}</p>
            </div>
            <StatusBadge status={c.status} />
          </div>
          <p className="text-sm text-silver">{c.contribution_items.length ? c.contribution_items.map((i) => `${i.quantity}x ${i.drink_name}`).join(" · ") : "Contribuição geral"}</p>
          {c.admin_note && <p className="text-xs text-silver-dark">Obs.: {c.admin_note}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <a href={`/api/contributions/${c.id}/receipt`} target="_blank" rel="noopener noreferrer" className="btn-ghost"><FileText size={14} /> Ver comprovante</a>
            <input className="input max-w-xs py-2" placeholder="Observação (opcional)" value={notes[c.id] ?? ""} onChange={(e) => setNotes({ ...notes, [c.id]: e.target.value })} aria-label="Observação" />
            <button className="btn-gold" disabled={busy === c.id} onClick={() => review(c.id, "aprovado")}>{busy === c.id ? <Spinner /> : <Check size={14} />} Aprovar</button>
            <button className="btn-danger" disabled={busy === c.id} onClick={() => review(c.id, "rejeitado")}><X size={14} /> Rejeitar</button>
          </div>
        </div>
      ))}
    </section>
  );
}

// ───────────── Participantes ─────────────
function Participants({ participants, me }: { participants: Participant[]; me: string }) {
  const router = useRouter();
  async function setRole(p: Participant, role: string) {
    const res = await fetch(`/api/admin/participants/${p.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) });
    const body = await res.json();
    if (!res.ok) return toast.error(body.error);
    toast.success("Papel atualizado.");
    router.refresh();
  }
  async function remove(p: Participant) {
    if (!confirm(`Excluir a conta de ${p.full_name || p.email}? Isso apaga tudo que a pessoa cadastrou e não pode ser desfeito.`)) return;
    const res = await fetch(`/api/admin/participants/${p.id}`, { method: "DELETE" });
    const body = await res.json();
    if (!res.ok) return toast.error(body.error);
    toast.success("Conta excluída.");
    router.refresh();
  }
  return (
    <section className="card overflow-x-auto p-0">
      <table className="w-full text-sm">
        <thead className="text-left text-xs uppercase text-silver">
          <tr><th className="p-3">Nome</th><th className="p-3">E-mail</th><th className="p-3">Desde</th><th className="p-3">Papel</th><th className="p-3" /></tr>
        </thead>
        <tbody>
          {participants.map((p) => (
            <tr key={p.id} className="border-t border-white/5">
              <td className="p-3">{p.full_name || "—"}</td>
              <td className="p-3 text-silver">{p.email}</td>
              <td className="p-3 text-silver">{dateTime(p.created_at)}</td>
              <td className="p-3">
                <select className="input w-auto py-1 text-xs" value={p.role} disabled={p.id === me} onChange={(e) => setRole(p, e.target.value)} aria-label={`Papel de ${p.full_name}`}>
                  <option value="participant">Participante</option>
                  <option value="admin">Admin</option>
                </select>
              </td>
              <td className="p-3 text-right">
                {p.id !== me && <button className="text-silver hover:text-red-300" onClick={() => remove(p)} aria-label={`Excluir ${p.full_name}`}><Trash2 size={16} /></button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

// ───────────── Votações ─────────────
function Polls({ polls }: { polls: Poll[] }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [form, setForm] = useState({ title: "", description: "", candidates: "" });
  const [newCand, setNewCand] = useState<Record<string, string>>({});

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const names = Array.from(new Set(form.candidates.split(/\n|,/).map((n) => n.trim()).filter(Boolean)));
    if (form.title.trim().length < 2) return toast.error("Dê um título à votação.");
    const { data, error } = await supabase.from("polls").insert({ title: form.title.trim(), description: form.description.trim() || null }).select("id").single();
    if (error) return toast.error("Não foi possível criar.");
    if (names.length) {
      const { error: e2 } = await supabase.from("poll_candidates").insert(names.map((name) => ({ poll_id: data.id, name })));
      if (e2) toast.error("Votação criada, mas houve erro ao adicionar candidatos.");
    }
    toast.success("Votação criada!");
    setForm({ title: "", description: "", candidates: "" });
    router.refresh();
  }

  async function addCandidate(poll: Poll) {
    const name = (newCand[poll.id] ?? "").trim();
    if (!name) return;
    const { error } = await supabase.from("poll_candidates").insert({ poll_id: poll.id, name });
    if (error) return toast.error(error.code === "23505" ? "Esse nome já está na lista." : "Erro ao adicionar.");
    setNewCand({ ...newCand, [poll.id]: "" });
    router.refresh();
  }

  async function removeCandidate(id: string, poll: Poll) {
    if (poll.turnout > 0 && !confirm("Já existem votos. Remover este candidato apaga os votos dele. Continuar?")) return;
    const { error } = await supabase.from("poll_candidates").delete().eq("id", id);
    if (error) return toast.error("Erro ao remover.");
    router.refresh();
  }

  async function close(poll: Poll) {
    if (!confirm(`Encerrar "${poll.title}"? O resultado será revelado para todos e a votação não poderá ser reaberta.`)) return;
    const { error } = await supabase.from("polls").update({ status: "encerrada" }).eq("id", poll.id);
    if (error) return toast.error(error.message);
    toast.success("Votação encerrada! Resultado liberado. 🏆");
    router.refresh();
  }

  async function remove(poll: Poll) {
    if (!confirm(`Excluir a votação "${poll.title}" e todos os votos? Não pode ser desfeito.`)) return;
    const { error } = await supabase.from("polls").delete().eq("id", poll.id);
    if (error) return toast.error("Erro ao excluir.");
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.5fr]">
      <form onSubmit={create} className="card h-fit space-y-3">
        <h2 className="section-title text-xl">Nova votação</h2>
        <input className="input" placeholder="Título (ex.: Imola do Ano)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} aria-label="Título" />
        <input className="input" placeholder="Descrição" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} aria-label="Descrição" />
        <textarea className="input min-h-28" placeholder="Candidatos (um por linha)" value={form.candidates} onChange={(e) => setForm({ ...form, candidates: e.target.value })} aria-label="Candidatos" />
        <button className="btn-gold w-full"><Plus size={14} /> Criar votação</button>
      </form>
      <div className="space-y-3">
        {polls.map((p) => (
          <div key={p.id} className="card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">{p.title}</p>
              <StatusBadge status={p.status} />
            </div>
            <p className="flex items-center gap-2 text-xs text-silver"><Lock size={12} /> {p.turnout} voto(s). Quem votou em quem nunca fica registrado.</p>
            <div className="flex flex-wrap gap-2">
              {p.poll_candidates.map((c) => (
                <span key={c.id} className="badge border-white/15">
                  {c.name}
                  {p.status === "aberta" && <button onClick={() => removeCandidate(c.id, p)} aria-label={`Remover ${c.name}`} className="text-silver hover:text-red-300"><X size={12} /></button>}
                </span>
              ))}
            </div>
            {p.status === "aberta" ? (
              <div className="flex flex-wrap gap-2">
                <input className="input max-w-[200px] py-2" placeholder="Novo candidato" value={newCand[p.id] ?? ""} onChange={(e) => setNewCand({ ...newCand, [p.id]: e.target.value })} aria-label="Novo candidato" />
                <button className="btn-ghost" onClick={() => addCandidate(p)}><Plus size={14} /> Adicionar</button>
                <button className="btn-gold" onClick={() => close(p)}><Trophy size={14} /> Encerrar e revelar</button>
              </div>
            ) : (
              <Link href={`/imola-do-ano/resultado/${p.id}`} className="btn-gold"><Trophy size={14} /> Ver resultado</Link>
            )}
            <button className="text-xs text-silver-dark hover:text-red-300" onClick={() => remove(p)}>Excluir votação</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ───────────── Memórias ─────────────
function Moderation({ memories }: { memories: Memory[] }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  async function toggle(m: Memory) {
    const { error } = await supabase.from("memories").update({ hidden: !m.hidden }).eq("id", m.id);
    if (error) return toast.error("Erro ao moderar.");
    toast.success(m.hidden ? "Memória visível novamente." : "Memória ocultada.");
    router.refresh();
  }
  async function remove(m: Memory) {
    if (!confirm("Excluir definitivamente esta memória?")) return;
    const { error } = await supabase.from("memories").delete().eq("id", m.id);
    if (error) return toast.error("Erro ao excluir.");
    await supabase.storage.from("memories").remove([m.media_path]);
    router.refresh();
  }
  if (!memories.length) return <p className="card text-sm text-silver">Nenhuma memória publicada.</p>;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {memories.map((m) => (
        <div key={m.id} className={cn("card space-y-2 p-2", m.hidden && "opacity-50")}>
          {m.media_type === "image" ? <img src={m.url} alt={m.caption ?? ""} className="aspect-square w-full rounded-lg object-cover" /> : <video src={m.url} className="aspect-square w-full rounded-lg object-cover" controls preload="metadata" />}
          <p className="truncate text-xs text-silver">{m.author_name} · {m.caption}</p>
          <div className="flex justify-between">
            <button className="btn-ghost px-3 py-1 text-xs" onClick={() => toggle(m)}>{m.hidden ? <><Eye size={12} /> Mostrar</> : <><EyeOff size={12} /> Ocultar</>}</button>
            <button className="text-silver hover:text-red-300" onClick={() => remove(m)} aria-label="Excluir"><Trash2 size={14} /></button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ───────────── Ideias ─────────────
function Ideas({ ideas }: { ideas: Idea[] }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  async function setStatus(id: string, status: string) {
    const { error } = await supabase.from("ideas").update({ status }).eq("id", id);
    if (error) return toast.error("Erro ao atualizar.");
    toast.success("Status atualizado.");
    router.refresh();
  }
  if (!ideas.length) return <p className="card text-sm text-silver">Nenhuma ideia enviada.</p>;
  return (
    <div className="space-y-2">
      {ideas.map((i) => (
        <div key={i.id} className="card flex flex-wrap items-center justify-between gap-2 p-4">
          <div>
            <p className="font-semibold">{i.title}</p>
            <p className="text-xs text-silver">{i.category} · por {i.author_name} · {dateTime(i.created_at)}</p>
          </div>
          <select className="input w-auto py-1.5 text-sm" value={i.status} onChange={(e) => setStatus(i.id, e.target.value)} aria-label="Status">
            <option value="recebida">Recebida</option>
            <option value="em_analise">Em análise</option>
            <option value="aprovada">Aprovada</option>
            <option value="recusada">Recusada</option>
          </select>
        </div>
      ))}
    </div>
  );
}

// ───────────── Configurações ─────────────
async function saveSettings(supabase: ReturnType<typeof createClient>, values: Record<string, string>) {
  const rows = Object.entries(values).map(([key, value]) => ({ key, value: value.trim(), updated_at: new Date().toISOString() }));
  const { error } = await supabase.from("app_settings").upsert(rows);
  if (error) throw error;
}

function StoreSettings({ settings }: { settings: Record<string, string> }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const keys = ["store1_name", "store1_url", "store2_name", "store2_url", "pix_key", "pix_holder", "split_people"];
  const [v, setV] = useState<Record<string, string>>(Object.fromEntries(keys.map((k) => [k, settings[k] ?? ""])));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    for (const k of ["store1_url", "store2_url"]) {
      if (v[k] && !/^https?:\/\//.test(v[k])) return toast.error("Os links das lojas precisam começar com http(s)://");
    }
    try {
      await saveSettings(supabase, v);
      toast.success("Configurações salvas.");
      router.refresh();
    } catch {
      toast.error("Erro ao salvar.");
    }
  }
  const field = (k: string, label: string, type = "text") => (
    <div>
      <label className="label" htmlFor={k}>{label}</label>
      <input id={k} type={type} className="input" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
    </div>
  );
  return (
    <form onSubmit={save} className="card grid max-w-3xl gap-4 sm:grid-cols-2">
      {field("store1_name", "Nome da loja 1")}
      {field("store1_url", "Link da loja 1", "url")}
      {field("store2_name", "Nome da loja 2")}
      {field("store2_url", "Link da loja 2", "url")}
      {field("pix_key", "Chave PIX para receber")}
      {field("pix_holder", "Titular da conta PIX")}
      {field("split_people", "Dividir carrinho entre (pessoas) — 0 = usar confirmados", "number")}
      <div className="flex items-end"><button className="btn-gold w-full">Salvar</button></div>
    </form>
  );
}

function SiteSettings({ settings }: { settings: Record<string, string> }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [credit, setCredit] = useState(settings.musa_credit ?? "");
  const [busy, setBusy] = useState<string | null>(null);

  async function upload(slot: string, file: File | undefined) {
    if (!file) return;
    setBusy(slot);
    try {
      const path = await uploadToBucket(supabase, "public-images", file, ["image/jpeg", "image/png", "image/webp"], LIMITS.publicImage);
      await saveSettings(supabase, { [slot]: publicImageUrl(supabase, path) });
      toast.success("Foto publicada.");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao enviar.");
    } finally {
      setBusy(null);
    }
  }
  async function clear(slot: string) {
    await saveSettings(supabase, { [slot]: "" });
    router.refresh();
  }
  async function saveCredit() {
    await saveSettings(supabase, { musa_credit: credit });
    toast.success("Crédito salvo.");
    router.refresh();
  }

  return (
    <div className="card max-w-3xl space-y-4">
      <h2 className="section-title text-xl">Fotos da musa (Andressa Urach)</h2>
      <p className="text-sm text-silver">Envie somente fotos que vocês têm direito de usar (autorização da pessoa/fotógrafo ou licença) e informe o crédito. As fotos aparecem na página inicial.</p>
      <div className="grid gap-4 sm:grid-cols-3">
        {["musa_image_1", "musa_image_2", "musa_image_3"].map((slot, i) => (
          <div key={slot} className="space-y-2">
            {settings[slot] ? (
              <img src={settings[slot]} alt={`Foto ${i + 1}`} className="aspect-[3/4] w-full rounded-xl object-cover" />
            ) : (
              <div className="flex aspect-[3/4] items-center justify-center rounded-xl border border-dashed border-white/15 text-xs text-silver">Vazio</div>
            )}
            <label className="btn-ghost w-full cursor-pointer">
              {busy === slot ? <Spinner /> : "Enviar foto"}
              <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(slot, e.target.files?.[0])} />
            </label>
            {settings[slot] && <button className="w-full text-xs text-silver-dark hover:text-red-300" onClick={() => clear(slot)}>Remover</button>}
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <input className="input" placeholder="Crédito / licença (ex.: Foto: Fulano — uso autorizado)" value={credit} onChange={(e) => setCredit(e.target.value)} aria-label="Crédito das fotos" />
        <button className="btn-gold" onClick={saveCredit}>Salvar</button>
      </div>
    </div>
  );
}

function Access({ value, envSet }: { value: string; envSet: boolean }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [code, setCode] = useState(value);
  async function save() {
    const v = code.trim();
    if (v && v.length < 4) return toast.error("Use um código com pelo menos 4 caracteres.");
    const { error } = await supabase.from("admin_settings").upsert({ key: "invite_code", value: v, updated_at: new Date().toISOString() });
    if (error) return toast.error("Erro ao salvar.");
    toast.success(v ? "Código de convite salvo." : "Código removido.");
    router.refresh();
  }
  const active = Boolean(code.trim()) || envSet;
  return (
    <div className="card max-w-2xl space-y-3">
      <h2 className="section-title text-xl">Código de convite</h2>
      <p className="text-sm text-silver">
        Quem digitar este código junto com nome e e-mail entra na hora, sem confirmar o e-mail. Mande o código só no grupo da festa:
        quem tiver o código e souber o e-mail de outra pessoa consegue entrar como ela. Administradores sempre entram por link no e-mail.
        Sem código, todos entram por link no e-mail, e qualquer pessoa com o endereço do site pode pedir um.
      </p>
      <div className={cn("rounded-xl p-3 text-sm", active ? "bg-emerald-500/10 text-emerald-300" : "bg-amber-500/10 text-amber-200")}>
        {active ? "✅ Entrada na hora, com o código." : "⚠️ Sem código: todos entram por link no e-mail."}
        {!code.trim() && envSet && " (usando a variável INVITE_CODE)"}
      </div>
      <div className="flex gap-2">
        <input className="input" placeholder="ex.: IMOLA2027" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Código de convite" />
        <button className="btn-gold" onClick={save}>Salvar</button>
      </div>
    </div>
  );
}

function Emails({ log, value, envValue, configured }: { log: EmailLog[]; value: string; envValue: string; configured: boolean }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [emails, setEmails] = useState(value);
  async function save() {
    const list = emails.split(/[,\n]/).map((e) => e.trim().toLowerCase()).filter(Boolean);
    const invalid = list.find((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
    if (invalid) return toast.error(`E-mail inválido: ${invalid}`);
    const { error } = await supabase.from("admin_settings").upsert({ key: "notification_emails", value: list.join(","), updated_at: new Date().toISOString() });
    if (error) return toast.error("Erro ao salvar.");
    toast.success("Lista de notificação salva.");
    router.refresh();
  }
  return (
    <div className="space-y-4">
      <div className={cn("card text-sm", configured ? "border-emerald-500/30" : "border-amber-500/40")}>
        {configured ? "✅ Envio de e-mails configurado." : "⚠️ Envio de e-mails NÃO configurado: defina GMAIL_USER e GMAIL_APP_PASSWORD (ou RESEND_API_KEY e EMAIL_FROM) nas variáveis de ambiente (veja o README). Nenhum e-mail é simulado."}
      </div>
      <div className="card max-w-2xl space-y-3">
        <h2 className="section-title text-xl">Quem recebe aviso de novo comprovante</h2>
        <textarea className="input min-h-24" placeholder="um e-mail por linha" value={emails} onChange={(e) => setEmails(e.target.value)} aria-label="E-mails de notificação" />
        {envValue && <p className="text-xs text-silver">Também recebem (variável ADMIN_NOTIFICATION_EMAILS): {envValue}</p>}
        <button className="btn-gold" onClick={save}>Salvar</button>
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase text-silver"><tr><th className="p-3">Quando</th><th className="p-3">Para</th><th className="p-3">Assunto</th><th className="p-3">Status</th></tr></thead>
          <tbody>
            {log.length === 0 && <tr><td colSpan={4} className="p-3 text-silver">Nenhum e-mail enviado ainda.</td></tr>}
            {log.map((l) => (
              <tr key={l.id} className="border-t border-white/5">
                <td className="p-3 text-silver">{dateTime(l.created_at)}</td>
                <td className="p-3">{l.to_email}</td>
                <td className="p-3">{l.subject}</td>
                <td className="p-3" title={l.error ?? ""}>{l.status === "enviado" ? "✅ enviado" : l.status === "falhou" ? "❌ falhou" : "⚠️ não configurado"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
