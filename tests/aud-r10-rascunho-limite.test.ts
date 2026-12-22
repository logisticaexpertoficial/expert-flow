import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AVISO_RASCUNHO_LONGO, LIMITE_TEXTO_RASCUNHO } from "../src/lib/rascunho.ts";

test("R10: o campo não usa maxLength (que cortava o texto colado em silêncio)", () => {
  const src = readFileSync("src/components/RascunhoDialog.tsx", "utf8");
  assert.doesNotMatch(src, /maxLength/);
  assert.match(src, /excedeLimite/);
  assert.match(src, /podeGerar = .*!excedeLimite/);
});

test("R10: aviso informa o tamanho, o limite e que nada foi cortado", () => {
  const m = AVISO_RASCUNHO_LONGO(12_345);
  assert.equal(LIMITE_TEXTO_RASCUNHO, 10_000);
  assert.match(m, /12\.345/);
  assert.match(m, /10\.000/);
  assert.match(m, /Nada foi cortado/);
});
