import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { listMemories } from "@/lib/memories";
import { PageHeader } from "@/components/ui";
import { MemoriesClient } from "./MemoriesClient";

export const dynamic = "force-dynamic";

export default async function MemoriasPage() {
  const { supabase, profile } = await getSessionProfile();
  if (!profile) redirect("/login");
  const memories = await listMemories(supabase);
  return (
    <>
      <PageHeader title="Memórias" emoji="📸" subtitle="Fotos e vídeos da virada. Visíveis só para quem tem conta no site." />
      <MemoriesClient memories={memories} userId={profile.id} isAdmin={profile.role === "admin"} />
    </>
  );
}
