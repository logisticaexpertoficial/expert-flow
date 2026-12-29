import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expandirPtBR } from "./fontePtBR.ts";
import { alturaResumoDistante, ALTURA_PALETA, enquadramentoAbertura, enquadramentoLegivel, fonteDistante, fonteNomeRaia, fonteTituloAtividade, larguraCalhaRaia, LARGURA_CABECALHO_RAIA_DISTANTE, MARGEM_CONSOLIDADO, MARGEM_PALETA, nivelDetalhe, PISO_TELA_TITULO, ZOOM_ABERTURA_MINIMO, ZOOM_MINIMO, zoomArredondado } from "../src/lib/lod.ts";

test("fonte-base da fase compensa o zoom e os cards mantêm 9 px a partir de 0,5x", () => {
  for (let i = ZOOM_MINIMO * 1000; i <= 2000; i++) {
    const zoom = i / 1000;
    assert.ok(fonteNomeRaia(zoom) * zoom >= PISO_TELA_TITULO, `fase @${zoom}`);
    const atividade = nivelDetalhe(zoomArredondado(zoom)) === "distante" ? fonteTituloAtividade(zoom, 18) : 14;
    if (zoom >= 0.5) assert.ok(atividade * zoom >= 9, `atividade @${zoom}`);
  }
  assert.equal(fonteNomeRaia(1), 16);
  assert.ok(fonteTituloAtividade(0.5, 18) < fonteDistante(0.5));
});

test("calha da raia: 280 por padrão, encolhe para não passar por baixo do 1º card, piso 120", () => {
  assert.equal(larguraCalhaRaia(null), LARGURA_CABECALHO_RAIA_DISTANTE);
  assert.equal(larguraCalhaRaia(170), 162);
  assert.equal(larguraCalhaRaia(240), 232);
  assert.equal(larguraCalhaRaia(40), 120);
});

test("abertura legível: fluxo alto enquadra pela largura com zoom ≥ 0,5 e alinha no topo", () => {
  const lim = { x: 0, y: 0, width: 1460, height: 2180 };
  assert.equal(enquadramentoLegivel(lim, 1200, 860, 0.6), null, "já legível: não mexe");
  const vp = enquadramentoLegivel(lim, 1200, 860, 0.25)!;
  assert.ok(vp.zoom >= ZOOM_ABERTURA_MINIMO && vp.zoom <= 1);
  assert.equal(vp.y, 24);
  assert.ok(vp.x >= 64 - 0.01);
  const largo = enquadramentoLegivel(lim, 3000, 700, 0.3)!;
  assert.equal(largo.zoom, 1);
  assert.equal(enquadramentoLegivel(lim, 0, 0, 0.25), null);
});

test("título do card ≥ 12 px na tela: resumo abaixo do limiar, card completo (text-sm) a partir dele", () => {
  for (const z of [0.6, 0.7, 0.76, 0.8, 0.85]) {
    assert.equal(nivelDetalhe(z), "distante", `@${z}`);
    assert.ok(fonteDistante(z) * z >= 12, `resumo @${z}`);
  }
  for (const z of [0.86, 0.9, 1, 1.5, 2]) {
    assert.equal(nivelDetalhe(z), "completo", `@${z}`);
    assert.ok(14 * z >= 12, `completo @${z}`);
  }
});

test("título ≥ 12 px também com o zoom arredondado que os cards usam (nível e fonte em passos de 0,05)", () => {
  for (let i = 60; i <= 200; i++) {
    const real = i / 100;
    const z = zoomArredondado(real);
    const fonte = nivelDetalhe(z) === "distante" ? fonteDistante(z) : 14;
    assert.ok(fonte * real >= 12, `zoom real ${real}: ${fonte} px`);
  }
});

test("resumo no novo limiar não passa da altura para a qual as raias são espaçadas", () => {
  for (const z of [0.6, 0.7, 0.76, 0.8, 0.85])
    assert.ok(alturaResumoDistante(fonteDistante(z)) <= alturaResumoDistante(), `@${z}`);
});

test("abertura legível reserva à direita a margem do card consolidado", () => {
  const lim = { x: 100, y: 50, width: 1460, height: 2180 };
  const vp = enquadramentoLegivel(lim, 1200, 860, 0.25)!;
  const direitaDoFluxo = vp.x + (lim.x + lim.width) * vp.zoom;
  assert.ok(direitaDoFluxo <= 1200 - MARGEM_CONSOLIDADO + 0.01, `fluxo termina em ${direitaDoFluxo}`);
  assert.ok(Math.abs(vp.zoom - (1200 - 64 - MARGEM_CONSOLIDADO) / lim.width) < 1e-9);
});

test("abertura legível sem o card (celular, direita = 0) mantém a folga mínima de 24 px", () => {
  const lim = { x: 0, y: 0, width: 1460, height: 2180 };
  const vp = enquadramentoLegivel(lim, 1200, 860, 0.25, undefined, 0)!;
  assert.ok(Math.abs(vp.zoom - (1200 - 64 - 24) / lim.width) < 1e-9);
  assert.ok(vp.zoom > enquadramentoLegivel(lim, 1200, 860, 0.25)!.zoom);
});

test("zoom legível sem invadir a margem do card: não reenquadra", () => {
  const lim = { x: 0, y: 0, width: 1460, height: 500 };
  assert.equal(enquadramentoLegivel(lim, 1200, 860, 0.6, undefined, undefined, 70), null);
  // Auditoria N4: fluxo sob a paleta (borda esquerda na tela < esquerda) é reenquadrado
  assert.notEqual(enquadramentoLegivel(lim, 1200, 860, 0.6, MARGEM_PALETA, undefined, 10), null);
  assert.equal(enquadramentoLegivel(lim, 1200, 860, 0.5, MARGEM_PALETA, undefined, 160), null);
});

test("N4: a folga da paleta só vale quando o fluxo começa sob ela (canto superior esquerdo)", () => {
  const paleta = { largura: MARGEM_PALETA, altura: ALTURA_PALETA };
  // Fluxo baixo e centralizado verticalmente: não perde zoom por causa da paleta.
  const baixo = { x: 0, y: 0, width: 1180, height: 100 };
  const a = enquadramentoAbertura(baixo, 1366, 768, undefined, undefined, { paleta })!;
  const b = enquadramentoAbertura(baixo, 1366, 768)!;
  assert.equal(a.zoom, b.zoom);
  // Fluxo alto, que começa no topo: não passa por baixo da paleta.
  const alto = { x: 0, y: 0, width: 900, height: 900 };
  const c = enquadramentoAbertura(alto, 1366, 768, undefined, undefined, { paleta })!;
  assert.ok(c.x + alto.x * c.zoom >= MARGEM_PALETA - 0.01);
});

test("zoom legível invadindo a margem: desloca para fora do card sem mudar o zoom e mantém o centro vertical", () => {
  const lim = { x: 100, y: 50, width: 1460, height: 500 };
  const vp = enquadramentoLegivel(lim, 1200, 860, 0.6, undefined, undefined, 102)!; // fitView centralizado
  assert.equal(vp.zoom, 0.6);
  assert.ok(vp.x + (lim.x + lim.width) * vp.zoom <= 1200 - MARGEM_CONSOLIDADO + 0.01);
  assert.ok(vp.x + lim.x * vp.zoom >= 64 - 0.01, "não passa por baixo da paleta");
  assert.equal(vp.y + lim.y * vp.zoom, (860 - lim.height * 0.6) / 2);
  assert.equal(enquadramentoLegivel(lim, 1200, 860, vp.zoom, undefined, undefined, vp.x), null, "estável depois de reenquadrar");
});

test("zoom legível invadindo a margem: reduz só o necessário e nunca amplia", () => {
  const lim = { x: 0, y: 0, width: 1460, height: 500 };
  const reduzido = enquadramentoLegivel(lim, 1200, 860, 0.7, undefined, undefined, 89)!;
  assert.ok(Math.abs(reduzido.zoom - (1200 - 64 - MARGEM_CONSOLIDADO) / lim.width) < 1e-9);
  assert.ok(reduzido.x + lim.width * reduzido.zoom <= 1200 - MARGEM_CONSOLIDADO + 0.01);
  const pequeno = { x: 0, y: 0, width: 800, height: 300 };
  assert.equal(enquadramentoLegivel(pequeno, 1200, 860, 0.9, undefined, undefined, 240)!.zoom, 0.9);
});

test("zoom legível invadindo a margem: nunca fica abaixo do zoom mínimo de abertura", () => {
  const vp = enquadramentoLegivel({ x: 0, y: 0, width: 2000, height: 500 }, 1200, 860, 0.55, undefined, undefined, 50)!;
  assert.equal(vp.zoom, ZOOM_ABERTURA_MINIMO);
  assert.equal(vp.x, 64);
});

test("celular (direita = 0): fluxo centralizado não reenquadra por causa da margem do card", () => {
  const lim = { x: 0, y: 0, width: 1460, height: 500 };
  assert.equal(enquadramentoLegivel(lim, 1200, 860, 0.6, undefined, 0, 162), null);
});

test("botão Enquadrar usa o mesmo enquadramento da abertura (com a margem do consolidado), sem fitView direto", () => {
  const canvas = ["WorkflowCanvas.tsx", "ControlesCanvas.tsx", "useNavegacaoCanvas.ts"].map((nome) => expandirPtBR(readFileSync(new URL(`../src/components/${nome}`, import.meta.url), "utf8"))).join("\n");
  assert.match(canvas, /aria-label="Enquadrar fluxo"\s+onClick=\{enquadrar\}/);
  const fn = canvas.match(/const enquadrar = \(\) => \{[\s\S]*?\n  \};/)?.[0] ?? "";
  assert.match(fn, /getViewportForBounds\(limites, width, height, ZOOM_MINIMO, ENQUADRAR\.maxZoom, ENQUADRAR\.padding\)/);
  assert.match(fn, /enquadramentoAbertura\(limites, width, height, undefined, ehCelular\(\) \? 0 : MARGEM_CONSOLIDADO, aberturaDoDispositivo\(\)\)/);
  assert.doesNotMatch(canvas, /\bfitView\(/);
});

test("fluxo de exemplo (988 px) em 1440 × 900: completo sem navegação e com ela; resumo com navegação e painel", () => {
  const lim = { x: 0, y: 0, width: 988, height: 100 };
  const zoomEm = (largura: number) => {
    const tudo = Math.min(1, largura / (lim.width * 1.15));
    const x = (largura - lim.width * tudo) / 2;
    return (enquadramentoLegivel(lim, largura, 820, tudo, undefined, undefined, x) ?? { zoom: tudo }).zoom;
  };
  assert.equal(zoomEm(1440), 1);
  assert.equal(nivelDetalhe(zoomArredondado(zoomEm(1440 - 240))), "completo");
  assert.equal(nivelDetalhe(zoomArredondado(zoomEm(1440 - 240 - 320))), "distante");
});

test("abertura legível: fluxo largo demais fica no zoom mínimo, alinhado à esquerda", () => {
  const vp = enquadramentoLegivel({ x: 0, y: 0, width: 4000, height: 2000 }, 1200, 860, 0.25)!;
  assert.equal(vp.zoom, ZOOM_ABERTURA_MINIMO);
  assert.equal(vp.x, 64);
});
