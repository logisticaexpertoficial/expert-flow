import { test } from "node:test";
import assert from "node:assert/strict";
import { oportunidades } from "../src/lib/oportunidades.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { criarElemento } from "../src/lib/elementos.ts";
test("pontuação: custo, frequência e tempo têm pesos iguais e teto; exclui automática e sistema", () => {
  const c = { nodes: [], edges: [] };
  const n = criarElemento("etapa", { x: 0, y: 0 }, c);
  n.data = {
    ...n.data,
    tempoMinutos: 60,
    frequenciaMensal: 100,
    custoHoraManual: 10,
  };
  assert.equal(
    oportunidades({ nodes: [n], edges: [] }, { cargos: [], sistemas: [] })[0]
      .pontuacao,
    100,
  );
  const zero = {
    ...n,
    id: "zero",
    data: { ...n.data, tempoMinutos: 0, frequenciaMensal: 0 },
  };
  const automatico = {
    ...n,
    id: "auto",
    data: { ...n.data, modo: "automatica" as const },
  };
  const sistema = {
    ...n,
    id: "sis",
    data: { ...n.data, modo: "sistema" as const },
  };
  const lista = oportunidades(
    { nodes: [zero, automatico, n, sistema], edges: [] },
    { cargos: [], sistemas: [] },
  );
  assert.deepEqual(
    lista.map((x) => x.id),
    [n.id, "zero"],
  );
  assert.equal(lista[1].pontuacao, 0);
  const h = {
    ...n,
    id: "h",
    data: { ...n.data, modo: "hibrida" as const, frequenciaMensal: 10000 },
  };
  assert.equal(
    oportunidades({ nodes: [h], edges: [] }, { cargos: [], sistemas: [] })[0]
      .pontuacao,
    100,
  );
  const r = resumoCenario(
    { nodes: [n, h, automatico, sistema], edges: [] },
    { cargos: [], sistemas: [] },
  );
  assert.equal(
    Object.values(r.custosPorModo).reduce((a, b) => a + b, 0) +
      r.sistemasMensal,
    r.totalMensal,
  );
});

test("pontuação: parcelas independentes e lista limitada às cinco maiores", () => {
  const n = criarElemento(
    "etapa",
    { x: 0, y: 0 },
    { nodes: [], edges: [] },
  );
  n.data = {
    ...n.data,
    tempoMinutos: 0,
    frequenciaMensal: 100,
    custoHoraManual: 0,
  };
  assert.equal(
    oportunidades({ nodes: [n], edges: [] }, { cargos: [], sistemas: [] })[0]
      .pontuacao,
    33,
  );
  const nodes = Array.from({ length: 8 }, (_, i) => ({
    ...n,
    id: String(i),
    data: { ...n.data, modo: "hibrida" as const, frequenciaMensal: i * 10 },
  }));
  const o = oportunidades({ nodes, edges: [] }, { cargos: [], sistemas: [] });
  assert.equal(o.length, 5);
  assert.deepEqual(
    o.map((e) => e.id),
    ["7", "6", "5", "4", "3"],
  );
});
