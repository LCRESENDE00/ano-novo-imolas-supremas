import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/ui";
import { CheckoutForm } from "./CheckoutForm";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ items?: string; valor?: string }> }) {
  const { supabase, profile } = await getSessionProfile();
  if (!profile) redirect("/login");
  const sp = await searchParams;
  const ids = (sp.items ?? "").split(",").filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  const settings = await getSettings(supabase);
  const { data: drinks } = ids.length
    ? await supabase.from("drinks").select("id, name, quantity, unit_price").in("id", ids)
    : { data: [] as { id: string; name: string; quantity: number; unit_price: number }[] };
  const suggested = Number(sp.valor);

  return (
    <>
      <PageHeader title="Finalizar contribuição" emoji="💸" subtitle="Faça o PIX, anexe o comprovante e pronto: a organização confere e você recebe a confirmação por e-mail." />
      <CheckoutForm
        drinks={drinks ?? []}
        suggestedAmount={Number.isFinite(suggested) && suggested > 0 ? suggested : 0}
        defaults={{ fullName: profile.full_name, email: profile.notification_email || profile.email || "" }}
        pix={{ key: settings.pix_key ?? "", holder: settings.pix_holder ?? "" }}
      />
    </>
  );
}
