"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { MailCheck } from "lucide-react";
import { Spinner } from "@/components/ui";

// Entrada sem senha: a pessoa informa nome e e-mail (e o código de convite, se houver) e recebe um link de acesso.
function LoginForm() {
  const params = useSearchParams();
  const linkError = params.get("erro") === "link";
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", invite: "" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/request-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Não foi possível enviar o link.");
      setSentTo(form.email.trim().toLowerCase());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível enviar o link.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-md flex-col justify-center">
      <div className="mb-8 text-center animate-rise">
        <p className="text-xs tracking-[0.4em] text-silver">ANO NOVO DAS</p>
        <h1 className="font-display text-4xl font-extrabold sm:text-5xl">
          <span className="gold-text">IMOLAS SUPREMAS</span>
        </h1>
        <p className="mt-3 text-sm text-silver">Sem senha e sem cadastro: coloque seu nome e e-mail e receba o link de acesso 🥂</p>
      </div>

      {linkError && !sentTo && (
        <p className="card mb-4 border-amber-500/40 text-sm text-amber-200" role="alert">
          Esse link de acesso expirou ou já foi usado. Peça um novo abaixo.
        </p>
      )}

      {sentTo ? (
        <div className="card space-y-3 text-center animate-rise" role="status">
          <MailCheck className="mx-auto text-gold" size={40} />
          <p className="font-display text-xl text-gold-light">Confira seu e-mail!</p>
          <p className="text-sm text-silver">Enviamos um link de acesso para <b className="text-neutral-100">{sentTo}</b>.</p>
          <p className="text-xs text-silver-dark">Não chegou? Olhe o spam ou a aba Promoções.</p>
          <button className="btn-ghost" onClick={() => setSentTo(null)}>Usar outro e-mail</button>
        </div>
      ) : (
        <form onSubmit={submit} className="card space-y-4 animate-rise">
          <div>
            <label className="label" htmlFor="name">Seu nome</label>
            <input id="name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} autoComplete="name" />
          </div>
          <div>
            <label className="label" htmlFor="email">E-mail</label>
            <input id="email" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoComplete="email" />
          </div>
          <div>
            <label className="label" htmlFor="invite">Código de convite</label>
            <input id="invite" className="input" value={form.invite} onChange={(e) => setForm({ ...form, invite: e.target.value })} placeholder="Enviado pela organização" autoComplete="off" />
          </div>
          <button className="btn-gold w-full" disabled={loading}>
            {loading && <Spinner />} Receber link de acesso
          </button>
        </form>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
