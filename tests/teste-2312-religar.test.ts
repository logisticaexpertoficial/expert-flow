import { test } from "node:test";
import assert from "node:assert/strict";
import { criarElemento } from "../src/lib/elementos.ts";
import { excluirReligando, ligacoesParaReligar } from "../src/lib/religar.ts";
import type { Aresta, Cenario, TipoNo } from "../src/lib/tipos.ts";

// Teste de 23/12 (F10): excluir um card do meio deixava o fluxo partido.

function cenario(nos: [string, TipoNo][], ligacoes: [string, string, string?, string?][]): Cenario {
  return {
    nodes: nos.map(([id, tipo], i) => ({ ...criarElemento(tipo, { x: i * 300, y: 0 }, { nodes: [], edges: [] }), id })),
    edges: ligacoes.map(([source, target, rotulo = "", sourceHandle], i): Aresta => ({
      id: `e${i}`, source, target, sourceHandle: sourceHandle ?? null, targetHandle: null, data: { rotulo, tipo: "normal" },
    })),
  };
}
const pares = (c: Cenario) => c.edges.map((e) => `${e.source}>${e.target}`).sort();

test("excluir atividade do meio liga a anterior à seguinte", () => {
  const c = cenario([["ini", "inicio"], ["a", "etapa"], ["b", "etapa"], ["fim", "fim"]],
    [["ini", "a"], ["a", "b"], ["b", "fim"]]);
  const r = excluirReligando(c, ["b"]);
  assert.equal(r.religadas, 1);
  assert.deepEqual(pares(r.cenario), ["a>fim", "ini>a"]);
  assert.ok(!r.cenario.nodes.some((n) => n.id === "b"));
});

test("cadeia de excluídos vira uma ligação só", () => {
  const c = cenario([["ini", "inicio"], ["a", "etapa"], ["b", "etapa"], ["fim", "fim"]],
    [["ini", "a"], ["a", "b"], ["b", "fim"]]);
  assert.deepEqual(pares(excluirReligando(c, ["a", "b"]).cenario), ["ini>fim"]);
});

test("saída de decisão mantém rótulo e ponto de saída", () => {
  const c = cenario([["d", "decisao"], ["x", "etapa"], ["y", "etapa"], ["fim", "fim"]],
    [["d", "x", "Não", "baixo"], ["d", "y", "Sim"], ["x", "fim"], ["y", "fim"]]);
  const [nova] = ligacoesParaReligar(c, ["x"]);
  assert.equal(nova.source, "d");
  assert.equal(nova.target, "fim");
  assert.equal(nova.sourceHandle, "baixo");
  assert.equal(nova.data?.rotulo, "Não");
});

test("não religa quando o caminho é ambíguo ou já existe", () => {
  const ambiguo = cenario([["a", "etapa"], ["b", "etapa"], ["c", "etapa"], ["d", "etapa"]],
    [["a", "b"], ["b", "c"], ["b", "d"]]);
  assert.equal(ligacoesParaReligar(ambiguo, ["b"]).length, 0);
  const repetida = cenario([["a", "etapa"], ["b", "etapa"], ["c", "etapa"]], [["a", "b"], ["b", "c"], ["a", "c"]]);
  assert.equal(ligacoesParaReligar(repetida, ["b"]).length, 0);
  const pontas = cenario([["a", "etapa"], ["b", "etapa"]], [["a", "b"]]);
  assert.equal(ligacoesParaReligar(pontas, ["b"]).length, 0);
});
