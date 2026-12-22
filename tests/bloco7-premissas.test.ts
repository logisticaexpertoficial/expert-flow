import { test } from "node:test";
import assert from "node:assert/strict";
import { frequenciasAtividades, idsSemFrequencia } from "../src/lib/consolidado.ts";
import { custoEtapa } from "../src/lib/custos.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { aplicarPatchAtividades } from "../src/lib/tabela.ts";
import type { Cenario } from "../src/lib/tipos.ts";

function exemplo() {
  const cliente = criarDadosExemplo().clientes[0];
  return { cliente, cenario: cliente.fluxos[0].atual };
}

test("frequências: mantém a ordem dos nós e exclui subprocessos e outros elementos", () => {
  const { cenario } = exemplo();
  const base = cenario.nodes[0];
  const misto: Cenario = { ...cenario, nodes: [
    cenario.nodes[2],
    { ...base, id: "sub", type: "subprocesso" },
    { ...base, id: "inicio", type: "inicio" },
    cenario.nodes[0],
  ] };
  assert.deepEqual(frequenciasAtividades(misto), [cenario.nodes[2], base].map((n) => ({
    id: n.id, nome: n.data.label, frequenciaMensal: n.data.frequenciaMensal,
  })));
  assert.deepEqual(frequenciasAtividades({ nodes: [], edges: [] }), []);
});

test("sem frequência: normaliza zero, negativos e não finitos sem alterar o cenário", () => {
  const { cenario } = exemplo();
  const valores = [0, -5, Number.NaN, 2.5];
  const teste: Cenario = { ...cenario, nodes: cenario.nodes.map((n, i) => ({
    ...n, data: { ...n.data, frequenciaMensal: valores[i] },
  })) };
  assert.deepEqual(frequenciasAtividades(teste).map((a) => a.frequenciaMensal), [0, 0, 0, 2.5]);
  assert.deepEqual(idsSemFrequencia(teste), teste.nodes.slice(0, 3).map((n) => n.id));
  assert.equal(teste.nodes[1].data.frequenciaMensal, -5);
  assert.deepEqual(idsSemFrequencia(cenario), []);
});

test("aplicar às sem frequência recalcula apenas as vazias e preserva custos já preenchidos", () => {
  const { cliente, cenario } = exemplo();
  const antes = aplicarPatchAtividades(cenario, [cenario.nodes[0].id, cenario.nodes[1].id], { frequenciaMensal: 0 });
  const ids = idsSemFrequencia(antes);
  const depois = aplicarPatchAtividades(antes, ids, { frequenciaMensal: 25 });
  assert.equal(ids.length, 2);
  for (const n of antes.nodes) {
    const atualizado = depois.nodes.find((a) => a.id === n.id)!;
    if (ids.includes(n.id)) {
      assert.equal(atualizado.data.frequenciaMensal, 25);
      assert.ok(custoEtapa(atualizado, cliente).mensal > custoEtapa(n, cliente).mensal);
    } else {
      assert.deepEqual(custoEtapa(atualizado, cliente), custoEtapa(n, cliente));
      assert.strictEqual(atualizado, n);
    }
  }
  assert.deepEqual(idsSemFrequencia(depois), []);
  assert.equal(antes.nodes[0].data.frequenciaMensal, 0);
});
