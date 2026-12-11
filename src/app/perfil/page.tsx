import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { ProfileForm } from "./ProfileForm";

export const dynamic = "force-dynamic";

export default async function PerfilPage() {
  const { profile } = await getSessionProfile();
  if (!profile) redirect("/login");
  return (
    <>
      <PageHeader title="Meu perfil" emoji="✨" subtitle="Cadastre o e-mail onde você quer receber a confirmação das bebidas pelas quais contribuiu." />
      <ProfileForm userId={profile.id} name={profile.full_name} loginEmail={profile.email ?? ""} notificationEmail={profile.notification_email ?? ""} />
    </>
  );
}
