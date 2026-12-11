"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { Spinner } from "@/components/ui";

const schema = z.object({
  full_name: z.string().trim().min(2, "Informe seu nome.").max(120),
  notification_email: z.string().trim().toLowerCase().email("E-mail inválido."),
});

export function ProfileForm({ userId, name, loginEmail, notificationEmail }: { userId: string; name: string; loginEmail: string; notificationEmail: string }) {
  const router = useRouter();
  const [form, setForm] = useState({ full_name: name, notification_email: notificationEmail || loginEmail });
  const [loading, setLoading] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const p = schema.safeParse(form);
    if (!p.success) return toast.error(p.error.issues[0].message);
    setLoading(true);
    const { error } = await createClient().from("profiles").update(p.data).eq("id", userId);
    setLoading(false);
    if (error) return toast.error("Não foi possível salvar.");
    toast.success("Perfil atualizado!");
    router.refresh();
  }

  return (
    <form onSubmit={save} className="card max-w-lg space-y-4">
      <div>
        <label className="label" htmlFor="p-name">Nome</label>
        <input id="p-name" className="input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
      </div>
      <div>
        <label className="label">E-mail de login</label>
        <p className="text-sm text-silver">{loginEmail}</p>
      </div>
      <div>
        <label className="label" htmlFor="p-mail">E-mail para confirmações de pagamento</label>
        <input id="p-mail" type="email" className="input" value={form.notification_email} onChange={(e) => setForm({ ...form, notification_email: e.target.value })} required />
        <p className="mt-1 text-xs text-silver-dark">Você recebe aqui o resumo com produtos, valor, data e status de cada contribuição.</p>
      </div>
      <button className="btn-gold" disabled={loading}>{loading && <Spinner />} Salvar</button>
    </form>
  );
}
