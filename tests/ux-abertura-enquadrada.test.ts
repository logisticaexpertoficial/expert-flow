import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { enquadramentoAbertura, enquadramentoLegivel, MARGEM_CONSOLIDADO, mostrarTudo, ZOOM_ABERTURA_MINIMO } from "../src/lib/lod.ts";

type Caixa = { x: number; y: number; width: number; height: number };
const naTela = (lim: Caixa, vp: { x: number; y: number; zoom: number }) => ({
  esq: vp.x + lim.x * vp.zoom,
  topo: vp.y + lim.y * vp.zoom,
  dir: vp.x + (lim.x + lim.width) * vp.zoom,
  base: vp.y + (lim.y + lim.height) * vp.zoom,
});

test("mostrarTudo replica o getViewportForBounds do React Flow (centraliza com padding)", () => {
  const lim = { x: 100, y: 200, width: 1000, height: 500 };
  const vp = mostrarTudo(lim, 1200, 800, 0.25, 1, 0.15);
  const zoom = Math.min(1200 / (1000 * 1.15), 800 / (500 * 1.15), 1);
  assert.ok(Math.abs(vp.zoom - zoom) < 1e-9);
  assert.ok(Math.abs(vp.x - (600 - 600 * zoom)) < 1e-9);
  assert.ok(Math.abs(vp.y - (400 - 450 * zoom)) < 1e-9);
});

test("bug do túnel: viewport ruim (zoom ≥ 0,5, fluxo deslocado para baixo/direita) era mantido; a abertura nova recentraliza", () => {
  const lim = { x: 0, y: 0, width: 600, height: 400 };
  // Caminho antigo: com zoom legível só olhava a borda direita no x atual — fluxo jogado para baixo ficava lá.
  const ruim = { x: 100, y: 700, zoom: 0.8 };
  assert.equal(enquadramentoLegivel(lim, 1400, 800, ruim.zoom, undefined, undefined, ruim.x), null, "antigo: não reenquadrava");
  // Caminho novo: parte sempre do "mostrar tudo" pelos limites dos nós, ignorando o viewport atual.
  const vp = enquadramentoAbertura(lim, 1400, 800)!;
  const t = naTela(lim, vp);
  assert.ok(t.esq >= 64 - 0.01, `esq ${t.esq}`);
  assert.ok(t.dir <= 1400 - MARGEM_CONSOLIDADO + 0.01, `dir ${t.dir}`);
  assert.ok(t.topo >= 0 && t.base <= 800, `vertical ${t.topo}..${t.base}`);
});

test("abertura: fluxo alto ([TESTE], muitas raias) abre com zoom ≥ 0,5, alinhado no topo e dentro da largura útil", () => {
  const lim = { x: 40, y: 30, width: 2400, height: 3200 };
  const vp = enquadramentoAbertura(lim, 1400, 800)!;
  assert.ok(vp.zoom >= ZOOM_ABERTURA_MINIMO);
  const t = naTela(lim, vp);
  assert.ok(Math.abs(t.topo - 24) < 1e-9);
  assert.ok(t.esq >= 64 - 0.01);
  assert.ok(t.esq < 1400 / 2, "começa na metade esquerda (não no canto direito)");
});

test("abertura é estável (mesmo resultado do botão Enquadrar) e nula sem tela medida", () => {
  const lim = { x: 0, y: 0, width: 900, height: 300 };
  assert.deepEqual(enquadramentoAbertura(lim, 1400, 800), enquadramentoAbertura(lim, 1400, 800));
  assert.equal(enquadramentoAbertura(lim, 0, 0), null);
  assert.equal(enquadramentoAbertura({ x: 0, y: 0, width: 0, height: 0 }, 1400, 800), null);
});

test("WorkflowCanvas: montagem e Enquadrar usam enquadramentoAbertura (não o viewport atual)", () => {
  const src = readFileSync(new URL("../src/components/useNavegacaoCanvas.ts", import.meta.url), "utf8");
  const usos = src.match(/enquadramentoAbertura\(/g) ?? [];
  assert.ok(usos.length >= 2, "abertura e botão");
  assert.ok(!/enquadramentoLegivel\([^)]*atual\.zoom/.test(src), "não parte do zoom atual");
});
