import { test } from "node:test";
import assert from "node:assert/strict";
import { sniffFileKind, RECEIPT_KINDS, MEMORY_KINDS } from "../src/lib/filetype.ts";

const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(32).fill(0)]);
const text = (s: string) => new Uint8Array([...Buffer.from(s), ...new Array(32).fill(0)]);

test("reconhece imagens, PDF e vídeos pelos magic bytes", () => {
  assert.equal(sniffFileKind(bytes(0xff, 0xd8, 0xff, 0xe0)), "jpeg");
  assert.equal(sniffFileKind(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), "png");
  assert.equal(sniffFileKind(text("RIFF\0\0\0\0WEBPVP8 ")), "webp");
  assert.equal(sniffFileKind(text("GIF89a")), "gif");
  assert.equal(sniffFileKind(text("%PDF-1.7")), "pdf");
  assert.equal(sniffFileKind(text("\0\0\0\x18ftypmp42")), "mp4");
  assert.equal(sniffFileKind(text("\0\0\0\x14ftypqt  ")), "mov");
  assert.equal(sniffFileKind(bytes(0x1a, 0x45, 0xdf, 0xa3)), "webm");
});

test("rejeita HTML/SVG/executáveis disfarçados", () => {
  assert.equal(sniffFileKind(text("<html><script>alert(1)</script>")), null);
  assert.equal(sniffFileKind(text("<svg xmlns='http://www.w3.org/2000/svg'>")), null);
  assert.equal(sniffFileKind(text("MZ\x90\0")), null);
  assert.equal(sniffFileKind(new Uint8Array()), null);
});

test("listas de tipos permitidos", () => {
  assert.ok(RECEIPT_KINDS.includes("pdf"));
  assert.ok(!RECEIPT_KINDS.includes("mp4"));
  assert.ok(MEMORY_KINDS.includes("mp4"));
  assert.ok(!MEMORY_KINDS.includes("pdf"));
});
