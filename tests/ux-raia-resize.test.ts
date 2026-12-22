import { test } from "node:test";
import assert from "node:assert/strict";
import { criarElemento } from "../src/lib/elementos.ts";
import { atribuirRaias, classificarMudancas, moverConteudo } from "../src/lib/raias.ts";

// Cenário: raia em (0,0) com uma atividade dentro, em (300,40).
function cenario() {
  const vazio = { nodes: [], edges: [] };
  const r = criarElemento("raia", { x: 0, y: 0 }, vazio);
  r.data.raiaTipo = "cargo";
  r.data.raiaRefId = "cargo";
  const a = criarElemento("etapa", { x: 300, y: 40 }, vazio);
  return { r, a, c: atribuirRaias({ nodes: [r, a], edges: [] }) };
}

test("raia: redimensionar pela borda esquerda/topo NÃO leva os quadros", () => {
  const { r, a, c } = cenario();
  // O NodeResizer emite position SEM `dragging` + dimensions com `resizing`.
  const changes = [
    { id: r.id, type: "position" },
    { id: r.id, type: "dimensions", resizing: true },
  ];
  const depois = moverConteudo(c, {
    ...c,
    nodes: c.nodes.map((n) => (n.id === r.id ? { ...n, position: { x: -120, y: -60 }, width: 1520, height: 460 } : n)),
  }, classificarMudancas(changes));
  const atv = depois.nodes.find((n) => n.id === a.id)!;
  assert.deepEqual(atv.position, { x: 300, y: 40 });
  assert.equal(atv.raiaId, r.id, "continua dentro da raia");
});

test("raia: redimensionar pela borda direita/baixo também não mexe nos quadros", () => {
  const { r, a, c } = cenario();
  const changes = [{ id: r.id, type: "dimensions", resizing: true }];
  const depois = moverConteudo(c, {
    ...c,
    nodes: c.nodes.map((n) => (n.id === r.id ? { ...n, width: 2000, height: 600 } : n)),
  }, classificarMudancas(changes));
  assert.deepEqual(depois.nodes.find((n) => n.id === a.id)!.position, { x: 300, y: 40 });
});

test("raia: arrastar a raia (cabeçalho/corpo) continua levando os quadros", () => {
  const { r, a, c } = cenario();
  const changes = [{ id: r.id, type: "position", dragging: true }];
  const depois = moverConteudo(c, {
    ...c,
    nodes: c.nodes.map((n) => (n.id === r.id ? { ...n, position: { x: 100, y: 50 } } : n)),
  }, classificarMudancas(changes));
  assert.deepEqual(depois.nodes.find((n) => n.id === a.id)!.position, { x: 400, y: 90 });
});

test("raia: arrastar raia + quadro selecionados juntos não desloca o quadro duas vezes", () => {
  const { r, a, c } = cenario();
  const changes = [
    { id: r.id, type: "position", dragging: true },
    { id: a.id, type: "position", dragging: true },
  ];
  const depois = moverConteudo(c, {
    ...c,
    nodes: c.nodes.map((n) =>
      n.id === r.id ? { ...n, position: { x: 100, y: 0 } } : n.id === a.id ? { ...n, position: { x: 400, y: 40 } } : n,
    ),
  }, classificarMudancas(changes));
  assert.deepEqual(depois.nodes.find((n) => n.id === a.id)!.position, { x: 400, y: 40 });
});
