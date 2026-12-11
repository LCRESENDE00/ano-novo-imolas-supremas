"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ExternalLink, Minus, Plus, Trash2, Wine, Store, ShoppingCart } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { publicImageUrl, uploadToBucket } from "@/lib/upload-client";
import { drinkSchema, firstError } from "@/lib/validation";
import { LIMITS } from "@/lib/filetype";
import { brl } from "@/lib/utils";
import { EmptyState, Spinner } from "@/components/ui";

export type Drink = {
  id: string;
  name: string;
  image_url: string | null;
  unit_price: number;
  quantity: number;
  store: string | null;
  user_id: string;
  author_name: string | null;
  created_at: string;
};

type StoreInfo = { key: string; name: string; url: string };

export function DrinksClient({ userId, isAdmin, stores, defaultSplit }: { userId: string; isAdmin: boolean; stores: StoreInfo[]; defaultSplit: number }) {
  const supabase = useMemo(() => createClient(), []);
  const [drinks, setDrinks] = useState<Drink[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [split, setSplit] = useState(Math.max(1, defaultSplit));
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", unitPrice: "", quantity: "1", store: "loja1", imageUrl: "" });
  const [image, setImage] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("drinks").select("*").order("created_at", { ascending: true });
    if (error) toast.error("Erro ao carregar o carrinho.");
    setDrinks((data as Drink[]) ?? []);
  }, [supabase]);

  useEffect(() => {
    load();
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [load]);

  const total = (drinks ?? []).reduce((acc, d) => acc + Number(d.unit_price) * d.quantity, 0);
  const selectedTotal = (drinks ?? []).filter((d) => selected.has(d.id)).reduce((acc, d) => acc + Number(d.unit_price) * d.quantity, 0);

  async function addDrink(e: React.FormEvent) {
    e.preventDefault();
    const parsed = drinkSchema.safeParse(form);
    if (!parsed.success) return toast.error(firstError(parsed.error));
    setSaving(true);
    try {
      let image_url: string | null = null;
      if (image) {
        const path = await uploadToBucket(supabase, "public-images", image, ["image/jpeg", "image/png", "image/webp"], LIMITS.publicImage);
        image_url = publicImageUrl(supabase, path);
      } else if (form.imageUrl.trim()) {
        if (!/^https:\/\//.test(form.imageUrl.trim())) throw new Error("O link da imagem precisa começar com https://");
        image_url = form.imageUrl.trim();
      }
      const { error } = await supabase.from("drinks").insert({
        name: parsed.data.name,
        unit_price: parsed.data.unitPrice,
        quantity: parsed.data.quantity,
        store: parsed.data.store,
        image_url,
        user_id: userId,
      });
      if (error) throw error;
      toast.success("Bebida adicionada ao carrinho! 🍾");
      setForm({ name: "", unitPrice: "", quantity: "1", store: form.store, imageUrl: "" });
      setImage(null);
      setFileKey((k) => k + 1);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível adicionar.");
    } finally {
      setSaving(false);
    }
  }

  async function changeQty(d: Drink, delta: number) {
    const quantity = d.quantity + delta;
    if (quantity < 1) return removeDrink(d);
    setDrinks((list) => list?.map((x) => (x.id === d.id ? { ...x, quantity } : x)) ?? null);
    const { error } = await supabase.from("drinks").update({ quantity }).eq("id", d.id);
    if (error) {
      toast.error("Não foi possível alterar a quantidade.");
      load();
    }
  }

  async function removeDrink(d: Drink) {
    if (!confirm(`Remover "${d.name}" do carrinho?`)) return;
    const { error } = await supabase.from("drinks").delete().eq("id", d.id);
    if (error) return toast.error("Não foi possível remover.");
    toast.success("Item removido.");
    setSelected((s) => {
      const n = new Set(s);
      n.delete(d.id);
      return n;
    });
    load();
  }

  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  const canEdit = (d: Drink) => d.user_id === userId || isAdmin;
  const checkoutHref = `/bebidas/checkout?${new URLSearchParams({
    items: Array.from(selected).join(","),
    valor: (selected.size ? selectedTotal : total / split).toFixed(2),
  })}`;

  return (
    <div className="space-y-8">
      <section className="grid gap-3 sm:grid-cols-2">
        {stores.map((s) => (
          <div key={s.key} className="card flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Store className="text-gold" />
              <div>
                <p className="font-semibold">{s.name}</p>
                <p className="text-xs text-silver">{s.url ? "Onde vamos comprar" : isAdmin ? "Configure o link em Admin → Lojas" : "Link ainda não definido"}</p>
              </div>
            </div>
            {s.url && (
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                Abrir <ExternalLink size={14} />
              </a>
            )}
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
        <form onSubmit={addDrink} className="card h-fit space-y-4">
          <h2 className="section-title flex items-center gap-2 text-xl"><Wine size={20} /> Adicionar bebida</h2>
          <div>
            <label className="label" htmlFor="d-name">Nome da bebida</label>
            <input id="d-name" className="input" placeholder="Ex.: Espumante brut 750ml" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="d-price">Preço unitário (R$)</label>
              <input id="d-price" className="input" type="number" step="0.01" min="0" inputMode="decimal" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} required />
            </div>
            <div>
              <label className="label" htmlFor="d-qty">Quantidade</label>
              <input id="d-qty" className="input" type="number" min="1" max="999" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="d-store">Loja</label>
            <select id="d-store" className="input" value={form.store} onChange={(e) => setForm({ ...form, store: e.target.value })}>
              {stores.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
              <option value="outra">Outra</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="drink-image">Imagem (JPG, PNG ou WEBP até 5 MB)</label>
            <input key={fileKey} id="drink-image" type="file" accept="image/jpeg,image/png,image/webp" className="input file:mr-3 file:rounded-full file:border-0 file:bg-gold/20 file:px-3 file:py-1 file:text-gold-light" onChange={(e) => setImage(e.target.files?.[0] ?? null)} />
            <input className="input mt-2" placeholder="…ou cole o link https da imagem" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} disabled={!!image} />
          </div>
          <p className="text-sm text-silver">Subtotal: <b className="text-gold-light">{brl((Number(form.unitPrice) || 0) * (Number(form.quantity) || 0))}</b></p>
          <button className="btn-gold w-full" disabled={saving}>{saving ? <Spinner /> : <Plus size={16} />} Adicionar ao carrinho</button>
        </form>

        <section className="space-y-4">
          <h2 className="section-title flex items-center gap-2 text-xl"><ShoppingCart size={20} /> Carrinho compartilhado</h2>
          {drinks === null && <div className="card flex justify-center"><Spinner className="text-gold" /></div>}
          {drinks?.length === 0 && <EmptyState>O carrinho está vazio. Adicione a primeira bebida! 🥂</EmptyState>}
          <ul className="space-y-3">
            {drinks?.map((d) => (
              <li key={d.id} className="card flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap">
                <input type="checkbox" className="h-5 w-5 accent-[#d4af37]" checked={selected.has(d.id)} onChange={() => toggle(d.id)} aria-label={`Selecionar ${d.name} para contribuir`} />
                {d.image_url ? (
                  <img src={d.image_url} alt={d.name} className="h-16 w-16 rounded-xl object-cover ring-1 ring-white/10" />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-night-700 text-2xl" aria-hidden>🍾</div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{d.name}</p>
                  <p className="text-xs text-silver">{brl(d.unit_price)} un. · adicionado por {d.author_name ?? "—"}</p>
                </div>
                <div className="flex items-center gap-2">
                  {canEdit(d) && <button className="btn-ghost p-2" onClick={() => changeQty(d, -1)} aria-label="Diminuir"><Minus size={14} /></button>}
                  <span className="w-8 text-center tabular-nums">{d.quantity}</span>
                  {canEdit(d) && <button className="btn-ghost p-2" onClick={() => changeQty(d, 1)} aria-label="Aumentar"><Plus size={14} /></button>}
                </div>
                <p className="w-24 text-right font-semibold text-gold-light">{brl(Number(d.unit_price) * d.quantity)}</p>
                {canEdit(d) && <button className="text-silver hover:text-red-300" onClick={() => removeDrink(d)} aria-label={`Remover ${d.name}`}><Trash2 size={16} /></button>}
              </li>
            ))}
          </ul>

          <div className="card space-y-3">
            <div className="flex items-center justify-between"><span className="text-silver">Total do carrinho</span><span className="font-display text-2xl text-gold-light">{brl(total)}</span></div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="split" className="text-sm text-silver">Dividir entre</label>
              <div className="flex items-center gap-2">
                <input id="split" type="number" min={1} max={500} className="input w-20 py-1.5" value={split} onChange={(e) => setSplit(Math.max(1, Number(e.target.value) || 1))} />
                <span className="text-sm text-silver">pessoas = <b className="text-gold-light">{brl(total / split)}</b> cada</span>
              </div>
            </div>
            {selected.size > 0 && <p className="text-sm">Itens selecionados: <b className="text-gold-light">{brl(selectedTotal)}</b></p>}
            <Link href={checkoutHref} className="btn-gold w-full" aria-disabled={!drinks?.length}>
              Finalizar contribuição {selected.size > 0 ? `(${selected.size} itens)` : "(minha parte)"}
            </Link>
            <p className="text-center text-xs text-silver-dark">Nenhuma cobrança é feita pelo site: você paga via PIX e envia o comprovante.</p>
          </div>
        </section>
      </div>
    </div>
  );
}
