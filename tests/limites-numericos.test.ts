import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { lerCampo, MAXIMO } from "../src/lib/limitesNumericos.ts";

test("lerCampo: válido, vazio e o motivo de cada recusa", () => {
  assert.deepEqual(lerCampo("1.000", MAXIMO.vezesPorMes), { valor: 1000, erro: null });
  assert.deepEqual(lerCampo("  ", 10), { valor: null, erro: null });
  assert.match(lerCampo("abc", 10).erro!, /só números/);
  assert.match(lerCampo("-50", 10).erro!, /negativo/);
  assert.equal(lerCampo("999999999999", MAXIMO.vezesPorMes).erro, "O máximo é 1.000.000");
  assert.equal(lerCampo("1.000.000", MAXIMO.vezesPorMes).valor, 1_000_000);
});

test("nenhuma tela lê número digitado por conta própria", () => {
  const pasta = new URL("../src/components/", import.meta.url);
  for (const arquivo of readdirSync(pasta).filter((f) => f.endsWith(".tsx"))) {
    const codigo = readFileSync(new URL(arquivo, pasta), "utf8");
    assert.doesNotMatch(codigo, /parseFloat\(\s*(?:e\.|texto)|Number\(\s*e\.target|type="number"/, arquivo);
  }
});
