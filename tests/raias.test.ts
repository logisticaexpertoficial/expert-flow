import { test } from "node:test";
import assert from "node:assert/strict";
import { criarElemento } from "../src/lib/elementos.ts";
import { atribuirRaias, moverConteudo } from "../src/lib/raias.ts";
test("raias: atribui cargo, troca para sistema e move conteúdo junto", () => {
  const vazio = { nodes: [], edges: [] };
  const r = criarElemento("raia", { x: 0, y: 0 }, vazio);
  r.data.raiaTipo = "cargo";
  r.data.raiaRefId = "cargo";
  const a = criarElemento("etapa", { x: 50, y: 50 }, vazio);
  const c = atribuirRaias({ nodes: [r, a], edges: [] });
  assert.equal(c.nodes[1].data.cargoId, "cargo");
  assert.equal(c.nodes[1].data.custoHoraManual, null);
  const movido = moverConteudo(c, {
    ...c,
    nodes: c.nodes.map((n) =>
      n.id === r.id ? { ...n, position: { x: 100, y: 100 } } : n,
    ),
  });
  assert.deepEqual(movido.nodes[1].position, { x: 150, y: 150 });
  const fora = atribuirRaias({
    ...c,
    nodes: [r, { ...c.nodes[1], position: { x: 2000, y: 0 } }],
  });
  assert.equal(fora.nodes[1].data.cargoId, null);
  const sistema = atribuirRaias({
    ...c,
    nodes: [
      { ...r, data: { ...r.data, raiaTipo: "sistema", raiaRefId: "erp" } },
      a,
    ],
  });
  assert.deepEqual(sistema.nodes[1].data.sistemaIds, ["erp"]);
});
test("raias: preserva custo manual ao editar, e limpa vínculos ao excluir raia", () => {
  const vazio = { nodes: [], edges: [] },
    r = criarElemento("raia", { x: 0, y: 0 }, vazio),
    a = criarElemento("etapa", { x: 50, y: 50 }, vazio);
  r.data.raiaTipo = "cargo";
  r.data.raiaRefId = "cargo";
  const c = atribuirRaias({ nodes: [r, a], edges: [] });
  c.nodes[1].data.custoHoraManual = 200;
  assert.equal(atribuirRaias(c).nodes[1].data.custoHoraManual, 200);
  const excluida = atribuirRaias({ ...c, nodes: c.nodes.slice(1) });
  assert.equal(excluida.nodes[0].data.cargoId, null);
});
