import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expandirPtBR } from "./fontePtBR.ts";
import { formatarBRL, formatarBRLCanvas, formatarBRLCompacto, LIMITE_COMPACTO_CANVAS } from "../src/lib/formato.ts";

// A5–A7 — só apresentação (conexões, formato R$ no canvas, acabamento). Modelo/cálculo intactos.
const ler = (p: string) => expandirPtBR(readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8"));
const canvas = ler("components/WorkflowCanvas.tsx") + ler("components/ControlesCanvas.tsx");
const ferramentas = ler("components/FerramentasCanvas.tsx");

test("A5: conexões com seta (ArrowClosed), linha mais forte, step e tracejado de retorno mantidos", () => {
  const aresta = ler("components/ArestaVisual.tsx");
  assert.match(aresta, /markerEnd: \{ type: MarkerType\.ArrowClosed/);
  // Bloco 2: degrau ortogonal continua, agora com cantos arredondados (smoothstep + borderRadius).
  assert.match(aresta, /type: "smoothstep"/);
  assert.match(aresta, /borderRadius: RAIO_CURVA_ARESTA/);
  assert.match(aresta, /"retorno" \? "6 4"/);
  assert.match(aresta, /ESPESSURA_ARESTA = 1\.75/);
});

test("A6: canvas compacta a partir de R$ 10 mil e mostra inteiro abaixo", () => {
  assert.equal(LIMITE_COMPACTO_CANVAS, 10_000);
  assert.equal(formatarBRLCanvas(9999), "R$\u00a09.999");
  assert.equal(formatarBRLCanvas(2212.4), "R$\u00a02.212");
  assert.equal(formatarBRLCanvas(0), "R$\u00a00");
  assert.equal(formatarBRLCanvas(13333), formatarBRLCompacto(13333));
  assert.equal(formatarBRLCanvas(-500), "−R$\u00a0500");
  assert.equal(formatarBRLCanvas(Number.NaN), "R$\u00a00");
  // Painéis/relatório continuam com o valor completo.
  assert.match(formatarBRL(2212.4), /2\.212,40/);
});

test("A6: cards e cabeçalhos de fase usam formatarBRLCanvas; tooltips com valor completo", () => {
  const etapa = ler("components/NoEtapa.tsx");
  const elem = ler("components/NoElemento.tsx");
  for (const s of [etapa, elem]) {
    assert.match(s, /formatarBRLCanvas/);
    assert.doesNotMatch(s, /formatarBRLCompacto\(/);
  }
  assert.match(elem, /Custo direto da fase: \$\{formatarBRL\(/);
});

test("A7: minimapa colorido por tipo, fase transparente e oculto com poucos nós", () => {
  assert.match(canvas, /raia: "transparent"/);
  assert.match(canvas, /nodeColor=\{corMinimapa\}/);
  assert.match(canvas, /nosNoMapa >= MINIMAPA_MIN_NOS && nosNoMapa <= MINIMAPA_MAX_NOS && \(/);
  assert.match(canvas, /onlyRenderVisibleElements/);
});

test("A7: dica de navegação só no primeiro uso, depois botão ?", () => {
  assert.match(ferramentas, /opsbp:dica-pan:v1/);
  assert.match(ferramentas, /aria-label="Ajuda de navegação"/);
  assert.match(ferramentas, /data-testid="dica-pan"/);
});

test("A7: legenda alinhada (modo = borda/fundo, custo direto, conexões)", () => {
  assert.match(ferramentas, /Modo \(cor da borda e do fundo do cartão\)/);
  assert.match(ferramentas, /ROTULO_CUSTO_CARD/);
  assert.match(ferramentas, /Tracejado: retorno/);
});

test("A7: lixeiras do topo/navegação viram menu ⋯ com confirmação + desfazer", () => {
  for (const [arq, item] of [
    ["components/ListaFluxos.tsx", "Excluir fluxo"],
    ["components/SeletorCliente.tsx", "Excluir cliente"],
  ]) {
    const s = ler(arq);
    assert.match(s, /<MenuMais/, arq);
    assert.ok(s.includes(`rotulo: "${item}"`), arq);
    assert.match(s, /await confirmar\(/, arq);
    assert.match(s, /avisarExclusao\(/, arq);
    assert.doesNotMatch(s, /não pode ser desfeita/, arq);
  }
  const menu = ler("components/MenuMais.tsx");
  assert.match(menu, /role="menu"/);
  assert.match(menu, /aria-haspopup="menu"/);
});

test("A7: títulos do topo usam a largura disponível e têm tooltip com o nome completo", () => {
  const barra = ler("components/BarraFluxo.tsx");
  const page = ler("app/app/page.tsx");
  assert.doesNotMatch(barra, /max-w-\[16rem\]/);
  assert.match(barra, /title=\{fluxo\.nome\}/);
  assert.match(page, /min-w-0 max-w-\[20rem\] max-xl:max-w-\[7rem\]/); // xl+: mais espaço; abaixo, teto que evita transbordo
  assert.match(page, /title=\{cliente\?\.nome\}/);
});
