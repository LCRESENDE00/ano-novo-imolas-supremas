"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Spinner } from "@/components/ui";

// Entrada sem senha: a pessoa informa nome e e-mail e recebe um link de acesso.
function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next")?.startsWith("/") ? params.get("next")! : "/";
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const email = form.email.trim().toLowerCase();
    if (form.name.trim().length < 2) return toast.error("Informe seu nome.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast.error("E-mail inválido.");
    setLoading(true);
    const { error } = await createClient().auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: true,
        data: { full_name: form.name.trim() },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setLoading(false);
    if (error) {
      return toast.error(/rate|security purposes/i.test(error.message) ? "Muitos pedidos seguidos. Espere um minuto e tente de novo." : error.message);
    }
    setSentTo(email);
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

      {sentTo ? (
        <div className="card space-y-3 text-center animate-rise" role="status">
          <MailCheck className="mx-auto text-gold" size={40} />
          <p className="font-display text-xl text-gold-light">Confira seu e-mail!</p>
          <p className="text-sm text-silver">Enviamos um link de acesso para <b className="text-neutral-100">{sentTo}</b>. Abra o link neste mesmo aparelho e navegador.</p>
          <p className="text-xs text-silver-dark">Não chegou? Olhe o spam ou a aba Promoções.</p>
          <button className="btn-ghost" onClick={() => setSentTo(null)}>Usar outro e-mail</button>
        </div>
      ) : (
        <form onSubmit={submit} className="card space-y-4 animate-rise">
          <div>
            <label className="label" htmlFor="name">Seu nome</label>
            <input id="name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoComplete="name" />
          </div>
          <div>
            <label className="label" htmlFor="email">E-mail</label>
            <input id="email" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoComplete="email" />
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
