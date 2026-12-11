import { test } from "node:test";
import assert from "node:assert/strict";
import { contributionSchema, guestSchema, songSchema, drinkSchema } from "../src/lib/validation.ts";

const validContribution = {
  fullName: "Maria da Silva",
  email: "MARIA@exemplo.com",
  whatsapp: "(11) 98888-7777",
  amount: "45.50",
  receiptPath: "00000000-0000-0000-0000-000000000000/abc.pdf",
};

test("contribuição válida é normalizada", () => {
  const r = contributionSchema.parse(validContribution);
  assert.equal(r.email, "maria@exemplo.com");
  assert.equal(r.whatsapp, "11988887777");
  assert.equal(r.amount, 45.5);
  assert.deepEqual(r.drinkIds, []);
});

test("contribuição inválida é rejeitada", () => {
  assert.equal(contributionSchema.safeParse({ ...validContribution, amount: "0" }).success, false);
  assert.equal(contributionSchema.safeParse({ ...validContribution, email: "x" }).success, false);
  assert.equal(contributionSchema.safeParse({ ...validContribution, whatsapp: "123" }).success, false);
  assert.equal(contributionSchema.safeParse({ ...validContribution, drinkIds: ["nao-e-uuid"] }).success, false);
});

test("convidado: telefone opcional, mas válido se informado", () => {
  assert.equal(guestSchema.safeParse({ name: "Ana", phone: "" }).success, true);
  assert.equal(guestSchema.safeParse({ name: "Ana", phone: "999" }).success, false);
  assert.equal(guestSchema.safeParse({ name: "Ana", phone: "21 99999-0000", companions: 25 }).success, false);
});

test("música: só aceita links de Spotify, YouTube ou SoundCloud", () => {
  assert.equal(songSchema.safeParse({ title: "Hit", url: "https://open.spotify.com/track/1", kind: "musica" }).success, true);
  assert.equal(songSchema.safeParse({ title: "Hit", url: "https://youtu.be/abc", kind: "musica" }).success, true);
  assert.equal(songSchema.safeParse({ title: "Hit", url: "https://evil.com/spotify.com/", kind: "musica" }).success, false);
  assert.equal(songSchema.safeParse({ title: "Hit", url: "javascript:alert(1)", kind: "musica" }).success, false);
});

test("bebida: quantidade e preço", () => {
  assert.equal(drinkSchema.safeParse({ name: "Espumante", unitPrice: "39.9", quantity: "2", store: "loja1" }).success, true);
  assert.equal(drinkSchema.safeParse({ name: "Espumante", unitPrice: "-1", quantity: "2", store: "loja1" }).success, false);
  assert.equal(drinkSchema.safeParse({ name: "Espumante", unitPrice: "10", quantity: "0", store: "loja1" }).success, false);
});
