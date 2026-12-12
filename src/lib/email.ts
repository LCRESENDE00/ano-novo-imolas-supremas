import "server-only";
import nodemailer from "nodemailer";
import { Resend } from "resend";
import type { SupabaseClient } from "@supabase/supabase-js";
import { brl, dateTime } from "./utils";

type SendResult = { status: "enviado" | "falhou" | "nao_configurado"; error?: string };

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function layout(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#0a0a0b;font-family:Arial,sans-serif;color:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:32px 24px">
    <p style="color:#d4af37;letter-spacing:4px;font-size:12px;margin:0">ANO NOVO DAS</p>
    <h1 style="color:#d4af37;font-family:Georgia,serif;margin:4px 0 24px">IMOLAS SUPREMAS 🥂</h1>
    <h2 style="font-size:18px;color:#fff">${escapeHtml(title)}</h2>
    ${body}
    <p style="color:#8a8a94;font-size:12px;margin-top:32px">Mensagem automática da plataforma da festa.</p>
  </div></body></html>`;
}

/** Serviço de envio configurado: Gmail (senha de app) tem prioridade; senão, Resend (domínio próprio). */
export function emailProvider(): "gmail" | "resend" | null {
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) return "gmail";
  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) return "resend";
  return null;
}

/** Entrega pelo serviço configurado. Devolve a mensagem de erro, ou null se o envio foi aceito. */
async function deliver(provider: "gmail" | "resend", to: string[], subject: string, html: string): Promise<string | null> {
  if (provider === "gmail") {
    const user = process.env.GMAIL_USER!;
    // O Google mostra a senha de app em blocos separados por espaço; o SMTP quer sem espaços.
    const pass = process.env.GMAIL_APP_PASSWORD!.replace(/\s/g, "");
    const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
    await transport.sendMail({ from: { name: "Imolas Supremas", address: user }, to, subject, html });
    return null;
  }
  const { error } = await new Resend(process.env.RESEND_API_KEY!).emails.send({ from: process.env.EMAIL_FROM!, to, subject, html });
  return error ? error.message : null;
}

/** Envia um e-mail real (Gmail ou Resend) e registra o resultado em email_log. Nunca simula envio. */
export async function sendEmail(
  admin: SupabaseClient,
  msg: { to: string[]; subject: string; html: string; kind: string },
): Promise<SendResult> {
  const recipients = msg.to.map((t) => t.trim()).filter(Boolean);
  if (recipients.length === 0) return { status: "nao_configurado", error: "Nenhum destinatário." };

  const provider = emailProvider();
  let result: SendResult;

  if (!provider) {
    result = { status: "nao_configurado", error: "Envio não configurado: defina GMAIL_USER/GMAIL_APP_PASSWORD ou RESEND_API_KEY/EMAIL_FROM." };
  } else {
    try {
      const error = await deliver(provider, recipients, msg.subject, msg.html);
      result = error ? { status: "falhou", error } : { status: "enviado" };
    } catch (e) {
      result = { status: "falhou", error: e instanceof Error ? e.message : String(e) };
    }
  }

  await admin.from("email_log").insert(
    recipients.map((to) => ({ to_email: to, subject: msg.subject, kind: msg.kind, status: result.status, error: result.error ?? null })),
  );
  return result;
}

/** E-mails do admin: lista do painel + variável de ambiente. */
export async function adminRecipients(admin: SupabaseClient) {
  const { data } = await admin.from("admin_settings").select("value").eq("key", "notification_emails").maybeSingle();
  const fromDb = (data?.value ?? "").split(",");
  const fromEnv = (process.env.ADMIN_NOTIFICATION_EMAILS ?? "").split(",");
  return Array.from(new Set([...fromDb, ...fromEnv].map((e) => e.trim().toLowerCase()).filter(Boolean)));
}

type Item = { drink_name: string; quantity: number; unit_price: number };

function itemsTable(items: Item[]) {
  if (items.length === 0) return `<p style="color:#c0c0c8">Contribuição geral para o carrinho de bebidas.</p>`;
  const rows = items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0">${i.quantity}x ${escapeHtml(i.drink_name)}</td><td style="text-align:right">${brl(i.unit_price * i.quantity)}</td></tr>`,
    )
    .join("");
  return `<table style="width:100%;border-collapse:collapse;color:#f5f5f5">${rows}</table>`;
}

const STATUS_LABEL: Record<string, string> = { pendente: "Pendente", aprovado: "Aprovado ✅", rejeitado: "Rejeitado ❌" };

export function newReceiptEmail(c: { full_name: string; email: string; amount: number; created_at: string }, items: Item[]) {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  return {
    subject: `Novo comprovante PIX: ${c.full_name} — ${brl(c.amount)}`,
    html: layout(
      "Novo comprovante aguardando confirmação",
      `<p><b>${escapeHtml(c.full_name)}</b> (${escapeHtml(c.email)}) enviou um comprovante de <b style="color:#d4af37">${brl(c.amount)}</b> em ${dateTime(c.created_at)}.</p>
       ${itemsTable(items)}
       <p><a href="${site}/admin" style="display:inline-block;background:#d4af37;color:#0a0a0b;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:bold">Conferir no painel</a></p>`,
    ),
  };
}

export function contributionStatusEmail(
  c: { full_name: string; amount: number; created_at: string; status: string; admin_note?: string | null },
  items: Item[],
) {
  return {
    subject: `Sua contribuição para as bebidas: ${STATUS_LABEL[c.status] ?? c.status}`,
    html: layout(
      `Olá, ${c.full_name}!`,
      `<p>Aqui está o resumo da sua contribuição para o Ano Novo das Imolas Supremas:</p>
       ${itemsTable(items)}
       <p><b>Valor pago:</b> ${brl(c.amount)}<br/>
          <b>Data do pagamento:</b> ${dateTime(c.created_at)}<br/>
          <b>Status da confirmação:</b> ${STATUS_LABEL[c.status] ?? c.status}</p>
       ${c.admin_note ? `<p><b>Observação:</b> ${escapeHtml(c.admin_note)}</p>` : ""}`,
    ),
  };
}
