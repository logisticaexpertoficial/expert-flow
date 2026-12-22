import { test } from "node:test";
import assert from "node:assert/strict";
import { criarElemento, tamanhoNo } from "../src/lib/elementos.ts";
import { ALTURA_CARD_ESTIMADA, posicaoLivre, tamanhoNovo } from "../src/lib/posicaoNova.ts";
import type { Cenario, EtapaNode } from "../src/lib/tipos.ts";

// Achado do stress (subprocesso): fase cheia com cards vizinhos FORA dela à direita → o novo elemento caía em cima deles.
const vazio: Cenario = { nodes: [], edges: [] };
const fase = (id: string, x: number, y: number, largura: number, altura: number): EtapaNode => ({
  ...criarElemento("raia", { x, y }, vazio),
  id,
  style: { width: largura, height: altura },
});
const card = (id: string, x: number, y: number): EtapaNode => ({ ...criarElemento("etapa", { x, y }, vazio), id });
const caixa = (n: EtapaNode) => {
  const t = tamanhoNo(n);
  return { x: n.position.x, y: n.position.y, l: t.largura, a: Math.max(t.altura, ALTURA_CARD_ESTIMADA) };
};

for (const tipo of ["subprocesso", "etapa", "decisao"] as const) {
  test(`posicaoLivre (${tipo}): fase cheia com vizinhos fora dela não cobre ninguém`, () => {
    const nodes = [fase("f1", -7, 80, 310, 300), card("a", 0, 120), card("b", 260, 120), card("c", 520, 120), card("d", 780, 120)];
    const r = posicaoLivre({ nodes, edges: [] }, tipo, { selecionadoId: "f1" });
    assert.equal(r.novaLarguraFase, undefined, "não alarga a fase por cima dos vizinhos");
    const t = tamanhoNovo(tipo);
    const novo = { x: r.posicao.x, y: r.posicao.y, l: t.largura, a: t.altura };
    for (const n of nodes.filter((n) => n.id !== "f1")) {
      const o = caixa(n);
      const cobre = novo.x < o.x + o.l && o.x < novo.x + novo.l && novo.y < o.y + o.a && o.y < novo.y + novo.a;
      assert.equal(cobre, false, `não pode cobrir ${n.id} (novo em ${novo.x},${novo.y})`);
    }
  });
}
