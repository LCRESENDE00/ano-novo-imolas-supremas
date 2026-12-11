import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/ui";
import { DrinksClient } from "./DrinksClient";

export const dynamic = "force-dynamic";

export default async function BebidasPage() {
  const { supabase, profile } = await getSessionProfile();
  if (!profile) redirect("/login");
  const settings = await getSettings(supabase);
  const { data: stats } = await supabase.rpc("dashboard_stats");

  return (
    <>
      <PageHeader title="Bebidas" emoji="🍾" subtitle="Carrinho compartilhado: todo mundo vê o que já foi adicionado. Escolha os itens que você vai bancar e envie o comprovante PIX." />
      <DrinksClient
        userId={profile.id}
        isAdmin={profile.role === "admin"}
        stores={[
          { key: "loja1", name: settings.store1_name || "Loja 1", url: settings.store1_url || "" },
          { key: "loja2", name: settings.store2_name || "Loja 2", url: settings.store2_url || "" },
        ]}
        defaultSplit={Number(settings.split_people) || Number(stats?.confirmed_people) || 1}
      />
    </>
  );
}
