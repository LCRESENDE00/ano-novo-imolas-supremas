import clsx, { type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function brl(value: number | string | null | undefined) {
  return Number(value ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function dateTime(value: string | Date) {
  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

export function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

/** Normaliza um telefone brasileiro para o formato internacional (55 + DDD + número). */
export function normalizePhone(value: string) {
  const digits = onlyDigits(value);
  if (digits.length === 10 || digits.length === 11) return "55" + digits;
  return digits;
}

export function detectPlatform(url?: string | null) {
  if (!url) return null;
  if (/spotify\.com/i.test(url)) return "Spotify";
  if (/youtube\.com|youtu\.be/i.test(url)) return "YouTube";
  if (/soundcloud\.com/i.test(url)) return "SoundCloud";
  return null;
}

export function partyDate() {
  return new Date(process.env.NEXT_PUBLIC_PARTY_DATE || "2027-01-01T00:00:00-03:00");
}

export function errorMessage(err: unknown) {
  if (err && typeof err === "object" && "message" in err) return String((err as { message: unknown }).message);
  return "Algo deu errado. Tente novamente.";
}
