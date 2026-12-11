"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Copy, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { uploadToBucket } from "@/lib/upload-client";
import { LIMITS } from "@/lib/filetype";
import { contributionSchema, firstError } from "@/lib/validation";
import { brl } from "@/lib/utils";
import { Spinner } from "@/components/ui";

type Drink = { id: string; name: string; quantity: number; unit_price: number };

export function CheckoutForm({
  drinks,
  suggestedAmount,
  defaults,
  pix,
}: {
  drinks: Drink[];
  suggestedAmount: number;
  defaults: { fullName: string; email: string };
  pix: { key: string; holder: string };
}) {
  const supabase = useMemo(() => createClient(), []);
  const [form, setForm] = useState({ fullName: defaults.fullName, email: defaults.email, whatsapp: "", amount: suggestedAmount ? suggestedAmount.toFixed(2) : "" });
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return toast.error("Anexe o comprovante PIX.");
    // Valida os dados antes de subir o arquivo, para não deixar comprovantes soltos no Storage.
    const check = contributionSchema.omit({ receiptPath: true }).safeParse({ ...form, drinkIds: drinks.map((d) => d.id) });
    if (!check.success) return toast.error(firstError(check.error));
    setLoading(true);
    let receiptPath: string | null = null;
    try {
      receiptPath = await uploadToBucket(supabase, "receipts", file, ["image/jpeg", "image/png", "image/webp", "application/pdf"], LIMITS.receipt);
      const res = await fetch("/api/contributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, receiptPath, drinkIds: drinks.map((d) => d.id) }),
      });
      const body = await res.json();
      if (!res.ok) {
        await supabase.storage.from("receipts").remove([receiptPath]);
        throw new Error(body.error ?? "Erro ao enviar.");
      }
      setDone(true);
      toast.success("Comprovante enviado! Pagamento aguardando confirmação.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="card mx-auto max-w-lg space-y-4 text-center animate-rise">
        <CheckCircle2 className="mx-auto text-gold" size={48} />
        <h2 className="font-display text-2xl text-gold-light">Recebemos seu comprovante!</h2>
        <p className="text-silver">Seu pagamento está <b className="text-amber-300">aguardando confirmação</b>. Assim que a organização conferir, você recebe um e-mail com o resumo.</p>
        <div className="flex justify-center gap-3">
          <Link href="/pagamentos" className="btn-gold">Ver meus pagamentos</Link>
          <Link href="/bebidas" className="btn-ghost">Voltar às bebidas</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
      <aside className="card h-fit space-y-4">
        <h2 className="section-title text-xl">Resumo</h2>
        {drinks.length === 0 ? (
          <p className="text-sm text-silver">Contribuição geral para o carrinho (sua parte da divisão).</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {drinks.map((d) => (
              <li key={d.id} className="flex justify-between gap-2"><span>{d.quantity}x {d.name}</span><span className="text-gold-light">{brl(d.unit_price * d.quantity)}</span></li>
            ))}
          </ul>
        )}
        <div className="rounded-xl border border-gold/30 bg-night-700 p-4">
          <p className="label">Chave PIX</p>
          {pix.key ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <code className="break-all text-gold-light">{pix.key}</code>
                <button type="button" className="btn-ghost p-2" aria-label="Copiar chave PIX" onClick={() => navigator.clipboard.writeText(pix.key).then(() => toast.success("Chave copiada!"))}><Copy size={14} /></button>
              </div>
              {pix.holder && <p className="mt-1 text-xs text-silver">Titular: {pix.holder}</p>}
            </>
          ) : (
            <p className="text-sm text-silver">A organização ainda não cadastrou a chave PIX. Combine com ela antes de pagar.</p>
          )}
        </div>
      </aside>

      <form onSubmit={submit} className="card space-y-4">
        <div>
          <label className="label" htmlFor="c-name">Nome completo</label>
          <input id="c-name" className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required minLength={3} autoComplete="name" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="c-email">E-mail</label>
            <input id="c-email" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoComplete="email" />
          </div>
          <div>
            <label className="label" htmlFor="c-wpp">WhatsApp</label>
            <input id="c-wpp" type="tel" className="input" placeholder="(11) 99999-9999" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} required autoComplete="tel" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="c-amount">Valor da contribuição (R$)</label>
          <input id="c-amount" type="number" step="0.01" min="0.01" className="input" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required inputMode="decimal" />
        </div>
        <div>
          <label className="label" htmlFor="c-file">Comprovante PIX (imagem ou PDF, até 10 MB)</label>
          <label htmlFor="c-file" className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-gold/40 bg-night-700 px-4 py-5 text-sm text-silver hover:border-gold">
            <Upload className="text-gold" size={20} />
            {file ? <span className="text-neutral-100">{file.name}</span> : "Toque para escolher o arquivo"}
          </label>
          <input id="c-file" type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </div>
        <button className="btn-gold w-full" disabled={loading}>{loading && <Spinner />} Enviar comprovante</button>
        <p className="text-center text-xs text-silver-dark">Seus dados ficam visíveis apenas para você e para a organização.</p>
      </form>
    </div>
  );
}
