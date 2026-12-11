import { cn } from "@/lib/utils";

export function PageHeader({ title, subtitle, emoji }: { title: string; subtitle?: string; emoji?: string }) {
  return (
    <div className="mb-8 animate-rise">
      <h1 className="font-display text-3xl font-bold sm:text-4xl">
        <span className="gold-text">{title}</span> {emoji && <span aria-hidden>{emoji}</span>}
      </h1>
      {subtitle && <p className="mt-2 max-w-2xl text-sm text-silver">{subtitle}</p>}
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  pendente: "border-amber-400/40 text-amber-300",
  aprovado: "border-emerald-400/40 text-emerald-300",
  rejeitado: "border-red-400/40 text-red-300",
  confirmado: "border-emerald-400/40 text-emerald-300",
  recusado: "border-red-400/40 text-red-300",
  recebida: "border-silver/40 text-silver",
  em_analise: "border-amber-400/40 text-amber-300",
  aprovada: "border-emerald-400/40 text-emerald-300",
  recusada: "border-red-400/40 text-red-300",
  aberta: "border-emerald-400/40 text-emerald-300",
  encerrada: "border-gold/40 text-gold-light",
};

const STATUS_LABELS: Record<string, string> = {
  pendente: "Pendente",
  aprovado: "Aprovado",
  rejeitado: "Rejeitado",
  confirmado: "Confirmado",
  recusado: "Recusado",
  recebida: "Recebida",
  em_analise: "Em análise",
  aprovada: "Aprovada",
  recusada: "Recusada",
  aberta: "Aberta",
  encerrada: "Encerrada",
};

export function StatusBadge({ status }: { status: string }) {
  return <span className={cn("badge", STATUS_STYLES[status] ?? "border-white/20")}>{STATUS_LABELS[status] ?? status}</span>;
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <div className="card text-center text-sm text-silver">{children}</div>;
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn("inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent", className)}
      aria-label="Carregando"
    />
  );
}
