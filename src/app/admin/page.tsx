import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { listMemories } from "@/lib/memories";
import { emailProvider } from "@/lib/email";
import { PageHeader } from "@/components/ui";
import { AdminClient } from "./AdminClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const { supabase, profile } = await getSessionProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "admin") redirect("/");

  const [contributions, participants, polls, ideas, emailLog, adminSettings, settings, memories, stats] = await Promise.all([
    supabase.from("contributions").select("*, contribution_items(drink_name, quantity, unit_price)").order("created_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name, email, notification_email, role, created_at").order("created_at"),
    supabase.from("polls").select("id, title, description, status, closed_at, poll_candidates(id, name)").order("created_at"),
    supabase.from("ideas").select("id, category, title, status, author_name, created_at").order("created_at", { ascending: false }),
    supabase.from("email_log").select("*").order("created_at", { ascending: false }).limit(50),
    supabase.from("admin_settings").select("key, value"),
    getSettings(supabase),
    listMemories(supabase, true),
    supabase.rpc("dashboard_stats"),
  ]);

  const turnouts = await Promise.all((polls.data ?? []).map((p) => supabase.rpc("poll_turnout", { p_poll: p.id })));

  return (
    <>
      <PageHeader title="Painel administrativo" emoji="🛡️" subtitle="Pagamentos, participantes, votações, moderação e configurações da festa." />
      <AdminClient
        me={profile.id}
        contributions={contributions.data ?? []}
        participants={participants.data ?? []}
        polls={(polls.data ?? []).map((p, i) => ({ ...p, turnout: Number(turnouts[i].data ?? 0) }))}
        ideas={ideas.data ?? []}
        emailLog={emailLog.data ?? []}
        notificationEmails={(adminSettings.data ?? []).find((s) => s.key === "notification_emails")?.value ?? ""}
        inviteCode={(adminSettings.data ?? []).find((s) => s.key === "invite_code")?.value ?? ""}
        envInviteSet={Boolean(process.env.INVITE_CODE)}
        envNotificationEmails={process.env.ADMIN_NOTIFICATION_EMAILS ?? ""}
        emailConfigured={emailProvider() !== null}
        settings={settings}
        memories={memories}
        stats={stats.data ?? {}}
      />
    </>
  );
}
