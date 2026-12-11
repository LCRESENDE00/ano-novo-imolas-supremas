import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { Bubbles } from "@/components/Bubbles";
import { getSessionProfile } from "@/lib/supabase/server";

const display = Playfair_Display({ subsets: ["latin"], variable: "--font-display", weight: ["500", "700", "800"] });
const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Ano Novo das Imolas Supremas 🥂",
  description: "Bebidas, convidados, músicas, memórias, ideias e a votação secreta da Imola do Ano.",
};

export const viewport: Viewport = { themeColor: "#0a0a0b", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await getSessionProfile();
  return (
    <html lang="pt-BR" className={`${display.variable} ${sans.variable}`}>
      <body>
        <Bubbles />
        {profile && <Nav name={profile.full_name || profile.email || ""} isAdmin={profile.role === "admin"} />}
        <main className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6">{children}</main>
        <Toaster theme="dark" position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
