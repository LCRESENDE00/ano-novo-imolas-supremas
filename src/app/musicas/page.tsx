import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { SongsClient } from "./SongsClient";

export const dynamic = "force-dynamic";

export default async function MusicasPage() {
  const { profile } = await getSessionProfile();
  if (!profile) redirect("/login");
  return (
    <>
      <PageHeader title="Músicas" emoji="🎶" subtitle="Sugira músicas, playlists e sets de DJ. As mais curtidas sobem no ranking." />
      <SongsClient userId={profile.id} isAdmin={profile.role === "admin"} />
    </>
  );
}
