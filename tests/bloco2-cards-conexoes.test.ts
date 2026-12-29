// Bloco 2 — Cards e conexões: cargo/sistema/tempo no card, legenda dos pontos, card novo em área livre na fase,
// conexões mais legíveis (destaque, área de clique, De → Para).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expandirPtBR } from "./fontePtBR.ts";
import { criarElemento, tamanhoNo } from "../src/lib/elementos.ts";
import { LEGENDA_PONTOS, marcasNoDesenho, type ClasseCor } from "../src/lib/coloracao.ts";
import { ALTURA_CARD_ESTIMADA, escolherFase, FOLGA_CARD, posicaoLivre, TOPO_FASE } from "../src/lib/posicaoNova.ts";
import { destaqueAresta, nomesConexao } from "../src/lib/conexoes.ts";
import type { Cenario, EtapaNode } from "../src/lib/tipos.ts";

const no = expandirPtBR(readFileSync(new URL("../src/components/NoEtapa.tsx", import.meta.url), "utf8"));
const canvas = expandirPtBR(readFileSync(new URL("../src/components/WorkflowCanvas.tsx", import.meta.url), "utf8") + readFileSync(new URL("../src/components/PainelConexao.tsx", import.meta.url), "utf8"));
const ferramentas = expandirPtBR(readFileSync(new URL("../src/components/FerramentasCanvas.tsx", import.meta.url), "utf8"));

const vazio: Cenario = { nodes: [], edges: [] };

function fase(id: string, x: number, y: number, largura = 1100, altura = 220): EtapaNode {
  const f = criarElemento("raia", { x, y }, vazio);
  return { ...f, id, style: { width: largura, height: altura } };
}
function card(id: string, x: number, y: number): EtapaNode {
  const c = criarElemento("etapa", { x, y }, vazio);
  return { ...c, id, data: { ...c.data, label: id } };
}
function caixa(n: EtapaNode) {
  const t = tamanhoNo(n);
  return { x: n.position.x, y: n.position.y, l: t.largura, a: Math.max(t.altura, ALTURA_CARD_ESTIMADA) };
}
const sobrepoe = (a: ReturnType<typeof caixa>, b: ReturnType<typeof caixa>) =>
  a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.a && b.y < a.y + a.a;

test("Bloco 2: card mostra cargo, sistema e tempo com rótulos claros", () => {
  assert.match(no, /data-testid="detalhes-card"/);
  assert.match(no, /data-testid="card-cargo"/);
  assert.match(no, /data-testid="card-sistema"/);
  assert.match(no, /data-testid="card-tempo"/);
  assert.match(no, /Cargo \(Gente\)/);
  assert.match(no, /Tempo por execução/);
  assert.match(no, /Sistema: nenhum vinculado/);
  // Rótulo visível do valor do card (não só no leitor de tela).
  assert.match(no, /data-testid="rotulo-custo-card"/);
});

test("Bloco 2: legenda dos pontos visível no desenho e completa no ⓘ", () => {
  assert.match(ferramentas, /export function LegendaPontos/);
  assert.match(ferramentas, /data-testid="legenda-pontos"/);
  assert.match(canvas, /<LegendaPontos marcas=\{marcasPontos\} cliente=\{cliente\} cenario=\{cenario\}/);
  // No ⓘ os pontos de comparação aparecem mesmo sem Proposto (com a nota de quando surgem).
  assert.match(ferramentas, /const marcas = \["so-atual", "so-proposto", "alterada"\] as const;/);
  for (const m of Object.values(LEGENDA_PONTOS)) assert.ok(m.rotulo.length > 3 && /^#/.test(m.cor));
});

test("Bloco 2: marcasNoDesenho lista só o que aparece, em ordem fixa", () => {
  const c = (p: Partial<ClasseCor>): ClasseCor => ({ presenca: null, rascunho: false, oportunidade: false, ...p }) as ClasseCor;
  assert.deepEqual(marcasNoDesenho(new Map()), []);
  const m = new Map<string, ClasseCor>([
    ["a", c({ oportunidade: true })],
    ["b", c({ rascunho: true })],
    ["c", c({ presenca: "igual" })],
    ["d", c({ presenca: "so-proposto" })],
  ]);
  assert.deepEqual(marcasNoDesenho(m), ["pendente", "so-proposto", "oportunidade"]);
  assert.deepEqual(marcasNoDesenho(m, true), ["pendente", "so-proposto", "oportunidade", "sugestao"]);
});

test("Bloco 2: card novo nasce dentro da fase, depois da calha e abaixo do cabeçalho, sem cobrir ninguém", () => {
  const f = fase("f1", 0, 0);
  const a = card("a", 240, 50);
  const b = card("b", 480, 50);
  const cen: Cenario = { nodes: [f, a, b], edges: [] };
  const r = posicaoLivre(cen, "etapa");
  assert.equal(r.faseId, "f1");
  assert.ok(r.posicao.y >= TOPO_FASE && r.posicao.x >= 240 - 1);
  const novo = { x: r.posicao.x, y: r.posicao.y, l: 208, a: ALTURA_CARD_ESTIMADA };
  for (const o of [a, b]) assert.ok(!sobrepoe(novo, caixa(o)), `sobrepõe ${o.id}`);
  assert.ok(novo.x + novo.l <= 1100 && novo.y + novo.a <= 220);
  assert.equal(r.novaLarguraFase, undefined);
});

test("Bloco 2: cards seguidos não se empilham no mesmo lugar", () => {
  let cen: Cenario = { nodes: [fase("f1", 0, 0)], edges: [] };
  const caixas: ReturnType<typeof caixa>[] = [];
  for (let i = 0; i < 3; i++) {
    const r = posicaoLivre(cen, "etapa");
    const n = card(`n${i}`, r.posicao.x, r.posicao.y);
    for (const c of caixas) assert.ok(!sobrepoe(caixa(n), c));
    caixas.push(caixa(n));
    cen = { ...cen, nodes: [...cen.nodes, n] };
  }
});

test("Bloco 2: escolhe a fase do card selecionado (ou a do centro da tela)", () => {
  const f1 = fase("f1", 0, 0);
  const f2 = fase("f2", 0, 260);
  const x = card("x", 300, 300);
  const cen: Cenario = { nodes: [f1, f2, x], edges: [] };
  assert.equal(escolherFase(cen, { selecionadoId: "x" })?.id, "f2");
  assert.equal(escolherFase(cen, { centroTela: { x: 500, y: 400 } })?.id, "f2");
  assert.equal(escolherFase(cen, {})?.id, "f1");
  assert.equal(posicaoLivre(cen, "etapa", { selecionadoId: "x" }).faseId, "f2");
  // Fase recolhida não recebe card.
  assert.equal(escolherFase(cen, { ocultas: new Set(["f1"]) })?.id, "f2");
});

test("Bloco 2: fase cheia → card à direita e a fase alarga (sem sobrepor)", () => {
  const f = fase("f1", 0, 0, 500, 220);
  const a = card("a", 240, 50);
  const cen: Cenario = { nodes: [f, a], edges: [] };
  const r = posicaoLivre(cen, "etapa");
  assert.equal(r.faseId, "f1");
  assert.ok(r.novaLarguraFase && r.novaLarguraFase > 500);
  assert.ok(r.posicao.x >= 240 + 208 + FOLGA_CARD);
});

test("Bloco 2: soltar no meio de um card vai para o lugar livre mais perto, ainda na fase", () => {
  const f = fase("f1", 0, 0);
  const a = card("a", 400, 60);
  const cen: Cenario = { nodes: [f, a], edges: [] };
  const r = posicaoLivre(cen, "etapa", { alvo: { x: 504, y: 120 } });
  assert.equal(r.faseId, "f1");
  assert.ok(!sobrepoe({ x: r.posicao.x, y: r.posicao.y, l: 208, a: ALTURA_CARD_ESTIMADA }, caixa(a)));
  assert.ok(r.posicao.y >= TOPO_FASE && r.posicao.x + 208 <= 1100);
});

test("Bloco 2: sem fases, grade antiga pulando o ocupado", () => {
  const a = card("a", 40, 80);
  const r = posicaoLivre({ nodes: [a], edges: [] }, "etapa");
  assert.equal(r.faseId, null);
  assert.deepEqual(r.posicao, { x: 300, y: 80 });
});

test("Bloco 2: conexões — destaque, área de clique, linha de ligação e De → Para", () => {
  assert.equal(destaqueAresta({ id: "e1", source: "a", target: "b" }, "e1", null), "selecionada");
  assert.equal(destaqueAresta({ id: "e1", source: "a", target: "b" }, null, "b"), "ligada");
  assert.equal(destaqueAresta({ id: "e1", source: "a", target: "b" }, "e2", "c"), null);
  const cen: Cenario = { nodes: [card("Separar", 0, 0), card("Conferir", 300, 0)], edges: [] };
  assert.deepEqual(nomesConexao(cen, { source: "Separar", target: "Conferir" }), { de: "Separar", para: "Conferir" });
  assert.match(readFileSync(new URL("../src/components/ArestaVisual.tsx", import.meta.url), "utf8"), /interactionWidth: AREA_CLIQUE_ARESTA/);
  assert.match(canvas, /connectionLineType=\{ConnectionLineType\.SmoothStep\}/);
  assert.match(canvas, /connectionRadius=\{raioConexao\}/);
  assert.match(canvas, /data-testid="conexao-de-para"/);
  assert.match(canvas, /Excluir conexão/);
});
