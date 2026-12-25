import assert from "node:assert/strict";
import { test } from "node:test";
import { avisosDoCenario } from "../src/lib/avisos.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { ordemDoFluxo } from "../src/lib/listaCelular.ts";
import { blocosA4 } from "../src/lib/recortesDesenho.ts";
import { limitarZoom } from "../src/lib/zoom.ts";

test("lista acompanha as ligações mesmo em sentido inverso e com retorno", () => {
  const { nodes } = criarDadosExemplo().clientes[0].fluxos[0].atual;
  const [a, b, c] = nodes;
  const ordem = ordemDoFluxo({ nodes: [a, c, b], edges: [
    { id: "1", source: c.id, target: b.id },
    { id: "2", source: b.id, target: a.id },
    { id: "3", source: a.id, target: c.id, data: { tipo: "retorno" } },
  ] });
  assert.deepEqual([...ordem.keys()], [c.id, b.id, a.id]);
});

test("zoom preserva o ajuste inicial e limita os dois extremos", () => {
  assert.deepEqual([0, 100, 125, 900].map(limitarZoom), [25, 100, 125, 800]);
});

test("detalhes A4 eliminam grandes vazios sem cortar as atividades", () => {
  const formas = [0, 260, 1700, 1700].map((x, i) => ({
    x, y: i === 3 ? 930 : 80, largura: 208, altura: 84, id: String(i), tipo: "etapa",
  }));
  const partes = blocosA4(formas, 2000, 1200);
  assert.equal(partes.length, 3);
  for (const f of formas) {
    const p = partes.find(p => p.ids.includes(f.id))!;
    assert.ok(p.x <= f.x && p.y <= f.y && p.x + p.largura >= f.x + f.largura && p.y + p.altura >= f.y + f.altura);
    assert.ok(11 * Math.min(680 / p.largura, 560 / p.altura) * 0.75 >= 8);
  }
});

test("aviso usa Assistida pelo sistema quando falta marcar o sistema", () => {
  const cliente = criarDadosExemplo().clientes[0];
  const etapa = cliente.fluxos[0].atual.nodes.find(n => n.type === "etapa")!;
  etapa.data.modo = "sistema";
  etapa.data.sistemaIds = [];
  const avisos = avisosDoCenario({ nodes: [etapa], edges: [] }, cliente);
  assert.ok(avisos.some(a => a.elementoId === etapa.id && a.texto.includes("Assistida pelo sistema, mas não tem sistema marcado.")));
});

test("desenho pequeno já cabe legível em A4 sem blocos", () => {
  const etapa = { x: 20, y: 20, largura: 208, altura: 84, id: "a", tipo: "etapa" };
  assert.deepEqual(blocosA4([etapa], 550, 450), []);
});
