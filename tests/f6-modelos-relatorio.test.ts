import { test } from "node:test";
import assert from "node:assert/strict";
import { ESCOLHA_PADRAO, lerEscolha, mostraTaxasPorCargo, secoesDoModelo, secoesVisiveis, TODAS_SECOES } from "../src/lib/modelosRelatorio.ts";

test("F6: tático é o relatório completo (padrão de sempre); estratégico é enxuto e sem desenhos", () => {
  assert.deepEqual(secoesDoModelo("tatico"), TODAS_SECOES);
  assert.deepEqual(ESCOLHA_PADRAO.secoes, TODAS_SECOES);
  const e = secoesDoModelo("estrategico");
  for (const s of ["fluxoAtual", "fluxoProposto", "custosAtual", "custosProposto", "comparativo"] as const) assert.ok(!e.includes(s), s);
  for (const s of ["capa", "sumario", "oportunidades", "atencao"] as const) assert.ok(e.includes(s), s);
});

test("F6: taxas de R$/h por cargo só nos modelos de trabalho (tático e personalizado)", () => {
  assert.equal(mostraTaxasPorCargo("estrategico"), false);
  assert.equal(mostraTaxasPorCargo("operacional"), false);
  assert.equal(mostraTaxasPorCargo("tatico"), true);
  assert.equal(mostraTaxasPorCargo("personalizado"), true);
});

test("F6: personalizado respeita a escolha e mantém a ordem das seções", () => {
  assert.deepEqual(secoesDoModelo("personalizado", ["premissas", "sumario"]), ["sumario", "premissas"]);
  assert.deepEqual(secoesDoModelo("personalizado", []), []);
});

test("F6: 'Pontos de atenção' não some com custo incompleto; seções do Proposto somem sem Proposto", () => {
  const v = secoesVisiveis(["sumario"], { temProposto: false, temPendencias: true });
  assert.ok(v.has("atencao"));
  const w = secoesVisiveis(["sumario"], { temProposto: false, temPendencias: false });
  assert.ok(!w.has("atencao"));
  const x = secoesVisiveis(TODAS_SECOES, { temProposto: false, temPendencias: false });
  for (const s of ["fluxoProposto", "custosProposto", "comparativo"] as const) assert.ok(!x.has(s));
  assert.ok(x.has("fluxoAtual"));
});

test("F6: leitura tolerante do que está guardado no navegador", () => {
  assert.deepEqual(lerEscolha(null), ESCOLHA_PADRAO);
  assert.deepEqual(lerEscolha("lixo"), ESCOLHA_PADRAO);
  assert.equal(lerEscolha({ modelo: "inventado", secoes: ["capa", "xyz"] }).modelo, "tatico");
  assert.deepEqual(lerEscolha({ modelo: "personalizado", secoes: ["premissas", "xyz", "capa"] }).secoes, ["capa", "premissas"]);
});
