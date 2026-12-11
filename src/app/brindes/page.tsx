import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { GiftsClient } from "./GiftsClient";

export const dynamic = "force-dynamic";

export default async function BrindesPage() {
  const { supabase, profile } = await getSessionProfile();
  if (!profile) redirect("/login");
  const { data: gifts } = await supabase.from("gifts").select("*").order("sort");
  return (
    <>
      <PageHeader title="Brindes" emoji="🎁" subtitle="Ideias criativas (e duvidosas) de brindes para a festa. Vote nos seus favoritos — pode votar em quantos quiser." />
      <GiftsClient gifts={gifts ?? []} userId={profile.id} />
    </>
  );
}
