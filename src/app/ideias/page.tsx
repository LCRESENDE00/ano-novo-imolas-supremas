import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { IdeasClient } from "./IdeasClient";

export const dynamic = "force-dynamic";

export default async function IdeiasPage() {
  const { profile } = await getSessionProfile();
  if (!profile) redirect("/login");
  return (
    <>
      <PageHeader title="Ideias para a festa" emoji="💡" subtitle="Decoração, comidas, bebidas, brincadeiras… manda tudo! Curta as ideias que você quer ver acontecer." />
      <IdeasClient userId={profile.id} isAdmin={profile.role === "admin"} />
    </>
  );
}
