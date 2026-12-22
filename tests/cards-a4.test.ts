import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COR_MARCA, INFO_MARCA, REGRA_CUSTO_CARD, legendaCard } from "../src/lib/coloracao.ts";

// A4 — cards: valor rotulado como custo direto e legenda das marcas só em tooltip.
const no = readFileSync(new URL("../src/components/NoEtapa.tsx", import.meta.url), "utf8");

test("legenda do card cita modo, pontos (vermelho/verde-azulado/laranja/âmbar) e oportunidade", () => {
  const l = legendaCard("Manual");
  assert.match(l, /modo de execução \(este: Manual\)/);
  assert.doesNotMatch(l, /tracejada/);
  assert.match(l, /Ponto âmbar no lugar do valor/);
  for (const cor of Object.values(COR_MARCA)) assert.ok(l.includes(cor), cor);
  assert.ok(l.includes(INFO_MARCA.oportunidade.rotulo.toLowerCase()));
  assert.ok(l.includes(`≥ 60`));
});

test("regra do custo direto: pessoas + uso; recursos e mensalidade 1× no fluxo", () => {
  assert.match(REGRA_CUSTO_CARD, /pessoas .*\+ uso de sistemas/);
  assert.match(REGRA_CUSTO_CARD, /Recursos e mensalidade .*1× no fluxo/);
});

test("NoEtapa: valor com custo direto (sr-only + tooltip) e legenda nos tooltips; sem texto longo na face", () => {
  assert.match(no, /<span className="sr-only">\{ROTULO_CUSTO_CARD\}: <\/span>/);
  assert.match(no, /\\n\$\{REGRA_CUSTO_CARD\}/);
  assert.ok((no.match(/\$\{legenda\}/g) ?? []).length >= 4, "legenda nos tooltips do modo e das marcas");
  assert.doesNotMatch(no, />\s*Legenda do card/);
});
