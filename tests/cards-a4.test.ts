import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expandirPtBR } from "./fontePtBR.ts";
import { REGRA_CUSTO_CARD } from "../src/lib/coloracao.ts";

// A4 — cards: valor rotulado como custo direto sem legenda repetida em cada card.
const no = expandirPtBR(readFileSync(new URL("../src/components/NoEtapa.tsx", import.meta.url), "utf8"));

test("regra do custo direto: pessoas + uso; recursos e mensalidade 1× no fluxo", () => {
  assert.match(REGRA_CUSTO_CARD, /pessoas .*\+ uso de sistemas/);
  assert.match(REGRA_CUSTO_CARD, /Equipamentos e mensalidade .*1× no fluxo/);
});

test("NoEtapa: valor com custo direto (sr-only + tooltip) ; a legenda completa fica só no botão Legenda", () => {
  assert.match(no, /<span className="sr-only">\{ROTULO_CUSTO_CARD\}: <\/span>/);
  assert.match(no, /\\n\$\{REGRA_CUSTO_CARD\}/);
  // Repetir a legenda inteira em cada card enchia o tooltip e o leitor de tela.
  assert.doesNotMatch(no, /legenda/i);
});
