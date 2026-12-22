import { test } from "node:test";
import assert from "node:assert/strict";
import { nomeExibicaoFluxo } from "../src/lib/nomeExibicaoFluxo.ts";

test("nome de exibição remove somente sufixo de cenário", () => {
  for (const sufixo of [" · Atual", " · Proposto", " - Atual", " (Atual)", " - proposto", " (PROPOSTO)"])
    assert.equal(nomeExibicaoFluxo("Faturamento" + sufixo), "Faturamento");
  for (const nome of ["Atual", "Faturamento", "Atual - revisão", "[TESTE] Faturamento", "Faturamento (Atual) revisão"])
    assert.equal(nomeExibicaoFluxo(nome), nome);
});
