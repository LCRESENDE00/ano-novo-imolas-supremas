"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Mail } from "lucide-react";
import { Spinner } from "@/components/ui";

export function ResendEmailButton({ id }: { id: string }) {
  const [loading, setLoading] = useState(false);
  async function send() {
    setLoading(true);
    try {
      const res = await fetch(`/api/contributions/${id}/email`, { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      toast.success("Confirmação enviada para o seu e-mail! 📬");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao enviar.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <button className="btn-ghost" onClick={send} disabled={loading}>
      {loading ? <Spinner /> : <Mail size={14} />} Receber por e-mail
    </button>
  );
}
