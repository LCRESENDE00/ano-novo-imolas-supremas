"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { MessageCircle, Pencil, Plus, Search, Trash2, UserPlus, X, Check } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { guestSchema, firstError } from "@/lib/validation";
import { normalizePhone } from "@/lib/utils";
import { EmptyState, Spinner, StatusBadge } from "@/components/ui";

export type Guest = {
  id: string;
  name: string;
  phone_hint: string | null;
  is_self: boolean;
  companions: number;
  status: "pendente" | "confirmado" | "recusado";
  notes: string | null;
  user_id: string;
  author_name: string | null;
};

type Row = { name: string; phone: string };

export function GuestsClient({ userId, isAdmin, myName }: { userId: string; isAdmin: boolean; myName: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [guests, setGuests] = useState<Guest[] | null>(null);
  const [phones, setPhones] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [me, setMe] = useState({ name: myName, phone: "", companions: "0", notes: "" });
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<Guest | null>(null);

  const load = useCallback(async () => {
    const [{ data, error }, { data: contacts }] = await Promise.all([
      supabase.from("guests").select("*").order("created_at"),
      supabase.from("guest_contacts").select("guest_id, phone"), // RLS: só os meus (ou todos, se admin)
    ]);
    if (error) toast.error("Erro ao carregar convidados.");
    setGuests((data as Guest[]) ?? []);
    setPhones(Object.fromEntries((contacts ?? []).map((c) => [c.guest_id, c.phone])));
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const alreadyIn = guests?.some((g) => g.is_self && g.user_id === userId);

  async function insertGuest(g: { name: string; phone: string; companions: number; notes: string; is_self: boolean }) {
    const { data, error } = await supabase
      .from("guests")
      .insert({ name: g.name, companions: g.companions, notes: g.notes || null, is_self: g.is_self, status: g.is_self ? "confirmado" : "pendente", user_id: userId })
      .select("id")
      .single();
    if (error) throw error;
    if (g.phone) {
      const { error: e2 } = await supabase.from("guest_contacts").insert({ guest_id: data.id, phone: normalizePhone(g.phone) });
      if (e2) {
        // Desfaz o convidado para não deixar duplicado quando a pessoa tentar de novo.
        await supabase.from("guests").delete().eq("id", data.id);
        throw new Error(`${g.name}: não foi possível salvar o WhatsApp.`);
      }
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const toInsert: { name: string; phone: string; companions: number; notes: string; is_self: boolean }[] = [];
      if (!alreadyIn) {
        const p = guestSchema.safeParse(me);
        if (!p.success) throw new Error(firstError(p.error));
        toInsert.push({ ...p.data, is_self: true });
      }
      for (const r of rows) {
        if (!r.name.trim()) continue;
        const p = guestSchema.safeParse({ name: r.name, phone: r.phone, companions: 0 });
        if (!p.success) throw new Error(`${r.name || "Convidado"}: ${firstError(p.error)}`);
        toInsert.push({ ...p.data, notes: "", is_self: false });
      }
      if (!toInsert.length) throw new Error("Adicione pelo menos um convidado.");
      let saved = 0;
      try {
        for (const g of toInsert) {
          await insertGuest(g);
          saved++;
        }
      } finally {
        // Tira da tela só quem já foi salvo, para uma nova tentativa não duplicar ninguém.
        if (saved > 0) {
          const savedRows = toInsert.slice(0, saved).filter((g) => !g.is_self).length;
          setRows((rs) => rs.filter((r) => r.name.trim()).slice(savedRows));
          load();
        }
      }
      toast.success(`${toInsert.length} ${toInsert.length > 1 ? "pessoas cadastradas" : "pessoa cadastrada"} ✨`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao cadastrar.");
    } finally {
      setSaving(false);
    }
  }

  async function saveEdit() {
    if (!editing) return;
    const { error } = await supabase
      .from("guests")
      .update({ name: editing.name.trim(), companions: editing.companions, status: editing.status, notes: editing.notes || null })
      .eq("id", editing.id);
    if (error) return toast.error("Não foi possível salvar.");
    const phone = phones[editing.id];
    if (phone !== undefined) {
      const digits = normalizePhone(phone);
      const { error: e2 } = digits
        ? await supabase.from("guest_contacts").upsert({ guest_id: editing.id, phone: digits })
        : await supabase.from("guest_contacts").delete().eq("guest_id", editing.id);
      if (e2) return toast.error("Telefone inválido.");
    }
    toast.success("Convidado atualizado.");
    setEditing(null);
    load();
  }

  async function remove(g: Guest) {
    if (!confirm(`Remover ${g.name} da lista?`)) return;
    const { error } = await supabase.from("guests").delete().eq("id", g.id);
    if (error) return toast.error("Não foi possível remover.");
    toast.success("Removido da lista.");
    load();
  }

  const canEdit = (g: Guest) => g.user_id === userId || isAdmin;
  const filtered = (guests ?? []).filter((g) =>
    [g.name, g.author_name, g.notes].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  const totalPeople = (guests ?? []).filter((g) => g.status !== "recusado").reduce((a, g) => a + 1 + g.companions, 0);
  const confirmed = (guests ?? []).filter((g) => g.status === "confirmado").reduce((a, g) => a + 1 + g.companions, 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
      <form onSubmit={submit} className="card h-fit space-y-4">
        <h2 className="section-title flex items-center gap-2 text-xl"><UserPlus size={20} /> Cadastro</h2>
        {alreadyIn ? (
          <p className="rounded-xl bg-gold/10 p-3 text-sm text-gold-light">Você já está na lista! Adicione abaixo quem vai com você.</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="g-name">Seu nome</label>
                <input id="g-name" className="input" value={me.name} onChange={(e) => setMe({ ...me, name: e.target.value })} required />
              </div>
              <div>
                <label className="label" htmlFor="g-phone">Seu WhatsApp</label>
                <input id="g-phone" type="tel" className="input" placeholder="(11) 99999-9999" value={me.phone} onChange={(e) => setMe({ ...me, phone: e.target.value })} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
              <div>
                <label className="label" htmlFor="g-comp">Acompanhantes</label>
                <input id="g-comp" type="number" min={0} max={20} className="input" value={me.companions} onChange={(e) => setMe({ ...me, companions: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="g-notes">Observações</label>
                <input id="g-notes" className="input" placeholder="Restrição alimentar, horário…" value={me.notes} onChange={(e) => setMe({ ...me, notes: e.target.value })} />
              </div>
            </div>
          </>
        )}

        <div className="space-y-2">
          <p className="label">Convidados que você vai levar</p>
          {rows.map((r, i) => (
            <div key={i} className="flex gap-2">
              <input className="input" placeholder="Nome" aria-label={`Nome do convidado ${i + 1}`} value={r.name} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <input className="input" type="tel" placeholder="WhatsApp" aria-label={`WhatsApp do convidado ${i + 1}`} value={r.phone} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, phone: e.target.value } : x)))} />
              <button type="button" className="px-2 text-silver hover:text-red-300" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label="Remover linha"><X size={16} /></button>
            </div>
          ))}
          <button type="button" className="btn-ghost w-full" onClick={() => setRows([...rows, { name: "", phone: "" }])}><Plus size={14} /> Adicionar convidado</button>
        </div>
        <button className="btn-gold w-full" disabled={saving}>{saving && <Spinner />} Salvar na lista</button>
      </form>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-silver"><b className="text-gold-light">{confirmed}</b> confirmadas · <b className="text-neutral-100">{totalPeople}</b> pessoas na lista</p>
          <label className="relative w-full sm:w-64">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-silver" />
            <input className="input pl-9" placeholder="Pesquisar…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Pesquisar convidados" />
          </label>
        </div>
        {guests === null && <div className="card flex justify-center"><Spinner className="text-gold" /></div>}
        {guests?.length === 0 && <EmptyState>Ninguém na lista ainda. Seja a primeira Imola a confirmar!</EmptyState>}

        <ul className="space-y-2">
          {filtered.map((g) =>
            editing?.id === g.id ? (
              <li key={g.id} className="card space-y-3 border-gold/40">
                <div className="grid gap-2 sm:grid-cols-2">
                  <input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} aria-label="Nome" />
                  <input className="input" type="tel" placeholder="WhatsApp" value={phones[g.id] ?? ""} onChange={(e) => setPhones({ ...phones, [g.id]: e.target.value })} aria-label="WhatsApp" />
                  <select className="input" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as Guest["status"] })} aria-label="Status">
                    <option value="pendente">Pendente</option>
                    <option value="confirmado">Confirmado</option>
                    <option value="recusado">Recusado</option>
                  </select>
                  <input className="input" type="number" min={0} max={20} value={editing.companions} onChange={(e) => setEditing({ ...editing, companions: Math.max(0, Number(e.target.value) || 0) })} aria-label="Acompanhantes" />
                </div>
                <input className="input" placeholder="Observações" value={editing.notes ?? ""} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} aria-label="Observações" />
                <div className="flex justify-end gap-2">
                  <button className="btn-ghost" onClick={() => setEditing(null)}>Cancelar</button>
                  <button className="btn-gold" onClick={saveEdit}><Check size={14} /> Salvar</button>
                </div>
              </li>
            ) : (
              <li key={g.id} className="card flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{g.name} {g.companions > 0 && <span className="text-xs text-silver">+{g.companions}</span>}</p>
                  <p className="text-xs text-silver">
                    {phones[g.id] ? `+${phones[g.id]}` : g.phone_hint ?? "sem telefone"} · {g.is_self ? "confirmou por conta própria" : `convidado(a) de ${g.author_name ?? "—"}`}
                  </p>
                  {g.notes && <p className="text-xs text-silver-dark">{g.notes}</p>}
                </div>
                <StatusBadge status={g.status} />
                {canEdit(g) && (
                  <div className="flex items-center gap-1">
                    {phones[g.id] && (
                      <a href={`/api/guests/${g.id}/whatsapp`} target="_blank" rel="noopener noreferrer" className="rounded-full p-2 text-emerald-300 hover:bg-emerald-500/10" aria-label={`Conversar com ${g.name} no WhatsApp`}>
                        <MessageCircle size={16} />
                      </a>
                    )}
                    <button className="rounded-full p-2 text-silver hover:text-gold-light" onClick={() => setEditing(g)} aria-label={`Editar ${g.name}`}><Pencil size={16} /></button>
                    <button className="rounded-full p-2 text-silver hover:text-red-300" onClick={() => remove(g)} aria-label={`Remover ${g.name}`}><Trash2 size={16} /></button>
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      </section>
    </div>
  );
}
