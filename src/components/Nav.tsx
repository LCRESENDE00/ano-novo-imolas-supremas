"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Home, Wine, Users, Music, Camera, Lightbulb, Crown, Gift, Shield, User, LogOut, Menu, X, Receipt,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export const NAV_ITEMS = [
  { href: "/", label: "Início", icon: Home },
  { href: "/bebidas", label: "Bebidas", icon: Wine },
  { href: "/pagamentos", label: "Pagamentos", icon: Receipt },
  { href: "/convidados", label: "Convidados", icon: Users },
  { href: "/musicas", label: "Músicas", icon: Music },
  { href: "/memorias", label: "Memórias", icon: Camera },
  { href: "/ideias", label: "Ideias", icon: Lightbulb },
  { href: "/imola-do-ano", label: "Imola do Ano", icon: Crown },
  { href: "/brindes", label: "Brindes", icon: Gift },
];

export function Nav({ name, isAdmin }: { name: string; isAdmin: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const items = [...NAV_ITEMS, { href: "/perfil", label: "Meu perfil", icon: User }, ...(isAdmin ? [{ href: "/admin", label: "Admin", icon: Shield }] : [])];

  async function logout() {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-night/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="font-display text-lg leading-tight">
          <span className="gold-text font-bold">Imolas Supremas</span> <span aria-hidden>🥂</span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Principal">
          {items.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm transition",
                isActive(href) ? "bg-gold/15 text-gold-light" : "text-neutral-300 hover:text-gold-light",
              )}
            >
              {label}
            </Link>
          ))}
          <button onClick={logout} className="ml-2 rounded-full p-2 text-neutral-400 hover:text-gold-light" aria-label="Sair">
            <LogOut size={18} />
          </button>
        </nav>

        <button className="rounded-full p-2 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Abrir menu" aria-expanded={open}>
          {open ? <X /> : <Menu />}
        </button>
      </div>

      {open && (
        <nav className="border-t border-white/10 bg-night-800 px-4 pb-4 lg:hidden" aria-label="Menu móvel">
          <p className="py-3 text-xs text-silver-dark">Olá, {name.split(" ")[0]} ✨</p>
          <div className="grid grid-cols-2 gap-2">
            {items.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-3 py-3 text-sm",
                  isActive(href) ? "border-gold/50 text-gold-light" : "border-white/10 text-neutral-200",
                )}
              >
                <Icon size={16} /> {label}
              </Link>
            ))}
            <button onClick={logout} className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-3 text-sm text-neutral-300">
              <LogOut size={16} /> Sair
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
