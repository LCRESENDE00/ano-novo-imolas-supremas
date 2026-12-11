import { NextResponse, type NextRequest } from "next/server";
import { jsonError, requireUser } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/server";
import { contributionSchema, firstError } from "@/lib/validation";
import { verifyUploadedObject } from "@/lib/uploads";
import { LIMITS, RECEIPT_KINDS } from "@/lib/filetype";
import { adminRecipients, newReceiptEmail, sendEmail } from "@/lib/email";

export async function POST(request: NextRequest) {
  const ctx = await requireUser();
  if ("error" in ctx) return ctx.error;

  const parsed = contributionSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return jsonError(firstError(parsed.error));
  const input = parsed.data;

  const admin = createAdminClient();

  let receipt;
  try {
    receipt = await verifyUploadedObject(admin, {
      bucket: "receipts",
      path: input.receiptPath,
      userId: ctx.user.id,
      kinds: RECEIPT_KINDS,
      maxBytes: () => LIMITS.receipt,
    });
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : "Comprovante inválido.");
  }

  const { data: contribution, error } = await admin
    .from("contributions")
    .insert({
      user_id: ctx.user.id,
      full_name: input.fullName,
      email: input.email,
      whatsapp: input.whatsapp,
      amount: input.amount,
      receipt_path: input.receiptPath,
      receipt_mime: receipt.mime,
    })
    .select()
    .single();
  if (error || !contribution) {
    console.error(error);
    return jsonError("Não foi possível registrar a contribuição.", 500);
  }

  let items: { drink_name: string; quantity: number; unit_price: number }[] = [];
  if (input.drinkIds.length) {
    const { data: drinks } = await admin.from("drinks").select("id, name, quantity, unit_price").in("id", input.drinkIds);
    items = (drinks ?? []).map((d) => ({ drink_name: d.name, quantity: d.quantity, unit_price: Number(d.unit_price) }));
    if (drinks?.length) {
      const { error: itemsError } = await admin
        .from("contribution_items")
        .insert(drinks.map((d) => ({ contribution_id: contribution.id, drink_id: d.id, drink_name: d.name, quantity: d.quantity, unit_price: d.unit_price })));
      if (itemsError) {
        console.error(itemsError);
        await admin.from("contributions").delete().eq("id", contribution.id);
        return jsonError("Não foi possível registrar as bebidas da contribuição. Tente novamente.", 500);
      }
    }
  }

  // Salva o e-mail informado como e-mail de notificação, se o participante ainda não tiver um.
  if (!ctx.profile.notification_email) {
    await admin.from("profiles").update({ notification_email: input.email }).eq("id", ctx.user.id);
  }

  const mail = newReceiptEmail(contribution, items);
  const emailResult = await sendEmail(admin, { to: await adminRecipients(admin), ...mail, kind: "novo_comprovante" });

  return NextResponse.json({ id: contribution.id, status: contribution.status, adminNotified: emailResult.status });
}
