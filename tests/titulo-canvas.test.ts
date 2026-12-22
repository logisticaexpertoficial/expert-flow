import assert from "node:assert/strict";
import test from "node:test";
import { criarElemento } from "../src/lib/elementos.ts";
import { fonteValorDistante, tetoTituloAtividade, fonteTituloAtividade, LIMIAR_DISTANTE, ZOOM_MINIMO } from "../src/lib/lod.ts";
import { fonteParaPalavra, palavrasTitulo, truncarTitulo } from "../src/lib/tituloCanvas.ts";

test("títulos ignoram quebras opcionais e conservam hífens do nome", () => {
  assert.deepEqual(palavrasTitulo("  Registrar\nrecebimen\u00adto\tpré-inspeção lote/\u200bvalidade  "),
    ["Registrar", "recebimento", "pré-inspeção", "lote/validade"]);
});

test("truncamento conserva o maior prefixo possível de palavras inteiras", () => {
  const palavras = ["Registrar", "recebimento", "no", "sistema"];
  const cabe = (trecho: string[]) => trecho.join(" ").length <= 22;
  assert.deepEqual(truncarTitulo(palavras, cabe), ["Registrar", "recebimento…"]);
  assert.deepEqual(truncarTitulo(["Endereçamento"], cabe), ["Endereçamento"]);
  assert.deepEqual(truncarTitulo(["Endereçamento", "dirigido"], (trecho) =>
    trecho.length <= 2 && trecho.every((palavra) => palavra.length <= 13)), ["Endereçamento", "dirigido"]);
  assert.deepEqual(truncarTitulo(["Endereçamento", "dirigido"], (trecho) =>
    trecho.length <= 2 && trecho.every((palavra) => palavra === "Endereçamento" || palavra === "…")), ["Endereçamento", "…"]);
  assert.deepEqual(truncarTitulo(["Endereçamento", "dirigido"], () => false), ["…"]);
});

test("fonte dos cards respeita a largura útil e volta a 14 px na face completa", () => {
  const vazio = { nodes: [], edges: [] };
  const etapa = criarElemento("etapa", { x: 0, y: 0 }, vazio);
  const sub = criarElemento("subprocesso", { x: 0, y: 0 }, vazio);
  etapa.data.label = "Descarregar carga";
  sub.data.label = "Endereçamento";
  const teto = tetoTituloAtividade({ nodes: [etapa, sub], edges: [] });
  assert.equal(teto, Math.floor(186 / ("Endereçamento".length * 0.62)));
  assert.ok(tetoTituloAtividade({ nodes: [etapa], edges: [] }) > teto);
  // Uma palavra mais curta pode ocupar mais espaço na fonte usada pelo navegador.
  const medido = tetoTituloAtividade({ nodes: [etapa, sub], edges: [] },
    (palavra) => palavra === "Descarregar" ? 8 : 7);
  assert.equal(medido, Math.floor(186 / 8));
  for (let i = ZOOM_MINIMO * 100; i < LIMIAR_DISTANTE * 100; i++) {
    const fonte = fonteTituloAtividade(i / 100, teto);
    assert.ok(fonte <= teto);
    assert.ok(fonteValorDistante(fonte) <= fonte);
  }
  assert.equal(fonteTituloAtividade(0.25, teto), teto);
  assert.equal(fonteTituloAtividade(0.9, teto), 14);
  assert.equal(fonteTituloAtividade(1.5, teto), 14);
});

test("fonte da fase diminui antes de truncar e respeita o mínimo", () => {
  assert.equal(fonteParaPalavra(22, 12, 95, 90), 22);
  assert.equal(fonteParaPalavra(22, 12, 95, 110), 19);
  assert.equal(fonteParaPalavra(22, 12, 95, 200), 12);
  assert.equal(fonteParaPalavra(10, 12, 95, 110), 10);
});
