// Identifica o tipo real do arquivo pelos primeiros bytes ("magic bytes"),
// sem confiar na extensão nem no Content-Type informado pelo navegador.

export type FileKind = "jpeg" | "png" | "webp" | "gif" | "pdf" | "mp4" | "mov" | "webm";

export const KIND_MIME: Record<FileKind, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

export const IMAGE_KINDS: FileKind[] = ["jpeg", "png", "webp"];
export const RECEIPT_KINDS: FileKind[] = ["jpeg", "png", "webp", "pdf"];
export const MEMORY_KINDS: FileKind[] = ["jpeg", "png", "webp", "gif", "mp4", "mov", "webm"];

export const MB = 1024 * 1024;
export const LIMITS = {
  receipt: 10 * MB,
  memoryImage: 15 * MB,
  memoryVideo: 50 * MB,
  publicImage: 5 * MB,
};

function startsWith(bytes: Uint8Array, sig: number[], offset = 0) {
  if (bytes.length < offset + sig.length) return false;
  return sig.every((b, i) => bytes[offset + i] === b);
}

function ascii(bytes: Uint8Array, start: number, end: number) {
  return String.fromCharCode(...bytes.slice(start, end));
}

export function sniffFileKind(bytes: Uint8Array): FileKind | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return "webp";
  if (ascii(bytes, 0, 6) === "GIF87a" || ascii(bytes, 0, 6) === "GIF89a") return "gif";
  if (ascii(bytes, 0, 5) === "%PDF-") return "pdf";
  if (startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return "webm";
  if (ascii(bytes, 4, 8) === "ftyp") {
    const brand = ascii(bytes, 8, 12);
    if (brand === "qt  ") return "mov";
    return "mp4";
  }
  return null;
}

export function isVideo(kind: FileKind) {
  return kind === "mp4" || kind === "mov" || kind === "webm";
}
