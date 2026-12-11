import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { GuestsClient } from "./GuestsClient";

export const dynamic = "force-dynamic";

export default async function ConvidadosPage() {
  const { profile } = await getSessionProfile();
  if (!profile) redirect("/login");
  return (
    <>
      <PageHeader title="Convidados" emoji="🥂" subtitle="Confirme sua presença e diga quem você vai levar. Os telefones ficam visíveis só para quem cadastrou e para a organização." />
      <GuestsClient userId={profile.id} isAdmin={profile.role === "admin"} myName={profile.full_name} />
    </>
  );
}
