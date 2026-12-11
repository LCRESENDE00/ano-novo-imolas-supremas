import { z } from "zod";

const phone = z
  .string()
  .transform((v) => v.replace(/\D/g, ""))
  .refine((v) => v.length >= 10 && v.length <= 13, "WhatsApp inválido (use DDD + número).");

export const contributionSchema = z.object({
  fullName: z.string().trim().min(3, "Informe o nome completo.").max(120),
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  whatsapp: phone,
  amount: z.coerce.number().positive("O valor precisa ser maior que zero.").max(100000),
  receiptPath: z.string().min(10),
  drinkIds: z.array(z.string().uuid()).max(200).default([]),
});

export const memorySchema = z.object({
  path: z.string().min(10),
  caption: z.string().trim().max(300).optional().default(""),
});

export const contributionReviewSchema = z.object({
  status: z.enum(["aprovado", "rejeitado"]),
  note: z.string().trim().max(500).optional(),
});

export const guestSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome.").max(120),
  phone: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v === "" || (v.length >= 10 && v.length <= 13), "WhatsApp inválido."),
  companions: z.coerce.number().int().min(0).max(20).default(0),
  notes: z.string().trim().max(500).optional().default(""),
});

export const songSchema = z.object({
  title: z.string().trim().min(1, "Informe o título.").max(160),
  artist: z.string().trim().max(120).optional().default(""),
  url: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^https:\/\/([a-z0-9-]+\.)*(spotify\.com|youtube\.com|youtu\.be|soundcloud\.com)\//i.test(v),
      "Use um link https do Spotify, YouTube ou SoundCloud.",
    ),
  kind: z.enum(["musica", "playlist", "set"]),
});

export const drinkSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome da bebida.").max(120),
  unitPrice: z.coerce.number().min(0, "Preço inválido.").max(100000),
  quantity: z.coerce.number().int().min(1).max(999),
  store: z.enum(["loja1", "loja2", "outra"]),
});

export const ideaSchema = z.object({
  category: z.enum(["melhoria", "decoracao", "bebidas", "comidas", "brincadeiras", "atividades", "outras"]),
  title: z.string().trim().min(3, "Dê um título à ideia.").max(140),
  description: z.string().trim().max(1000).optional().default(""),
});

export function firstError(err: z.ZodError) {
  return err.issues[0]?.message ?? "Dados inválidos.";
}
