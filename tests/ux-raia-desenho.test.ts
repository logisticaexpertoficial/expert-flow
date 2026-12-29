import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expandirPtBR } from "./fontePtBR.ts";
import { criarElemento, tamanhoNo } from "../src/lib/elementos.ts";
import { adicionarRaiaDesenhada, atribuirRaias, posicaoRaiaRapida, RAIA_MINIMA, retanguloRaia } from "../src/lib/raias.ts";

const vazio = { nodes: [], edges: [] };
function comQuadros() {
  const a = criarElemento("etapa", { x: 300, y: 40 }, vazio);
  const b = criarElemento("etapa", { x: 900, y: 600 }, vazio);
  return { a, b, c: atribuirRaias({ nodes: [{ ...a, selected: true }, b], edges: [] }) };
}

test("desenho: retângulo normalizado de qualquer canto e com tamanho mínimo", () => {
  assert.deepEqual(retanguloRaia({ x: 800, y: 300 }, { x: 100, y: 20 }), { x: 100, y: 20, largura: 700, altura: 280 });
  const pequeno = retanguloRaia({ x: 10, y: 10 }, { x: 30, y: 25 });
  assert.equal(pequeno.largura, RAIA_MINIMA.largura);
  assert.equal(pequeno.altura, RAIA_MINIMA.altura);
});

test("desenho: raia desenhada sobre quadros NÃO move nenhum quadro; só a raia nova entra", () => {
  const { a, b, c } = comQuadros();
  const raia = criarElemento("raia", { x: 0, y: 0 }, c);
  const depois = adicionarRaiaDesenhada(c, raia, retanguloRaia({ x: 200, y: 0 }, { x: 700, y: 200 }));
  assert.equal(depois.nodes.length, 3);
  assert.deepEqual(depois.nodes.find((n) => n.id === a.id)!.position, a.position);
  assert.deepEqual(depois.nodes.find((n) => n.id === b.id)!.position, b.position);
  const r = depois.nodes.find((n) => n.id === raia.id)!;
  assert.deepEqual(r.position, { x: 200, y: 0 });
  assert.deepEqual(tamanhoNo(r), { largura: 500, altura: 200 });
  assert.equal(r.zIndex, -1, "raia no fundo");
  assert.equal(r.selected, true, "raia nova selecionada");
  assert.equal(depois.nodes.filter((n) => n.selected).length, 1, "o resto é desmarcado");
  // Pertencimento continua geométrico (rollup/cargo da raia): A (centro dentro) pertence, B não.
  assert.equal(depois.nodes.find((n) => n.id === a.id)!.raiaId, raia.id);
  assert.equal(depois.nodes.find((n) => n.id === b.id)!.raiaId, null);
});

test("raia rápida: cai abaixo de tudo (nunca por cima dos quadros); canvas vazio no canto", () => {
  assert.deepEqual(posicaoRaiaRapida(vazio), { x: 40, y: 80 });
  const { c } = comQuadros();
  const p = posicaoRaiaRapida(c);
  assert.equal(p.x, 300);
  assert.ok(p.y >= 600 + 84, `y=${p.y} deve ficar abaixo do quadro mais baixo`);
});

test("grude: a raia só se arrasta pelo cabeçalho; o corpo não captura o mouse", () => {
  const canvas = readFileSync("src/components/useMudancasCanvas.ts", "utf8");
  const no = readFileSync("src/components/NoElemento.tsx", "utf8");
  const css = readFileSync("src/app/globals.css", "utf8");
  assert.match(canvas, /dragHandle: "\.raia-pega"/, "dragHandle no cabeçalho");
  assert.match(no, /data-testid="cabecalho-raia"/);
  assert.match(no, /className=\{`raia-pega /, "cabeçalho é a pega");
  assert.match(css, /\.react-flow__node-raia \{ pointer-events: none !important; \}/, "corpo transparente ao mouse");
  assert.match(css, /\.react-flow__node-raia \.raia-pega,\s*\.react-flow__node-raia \.raia-selecao,\s*\.react-flow__node-raia \.react-flow__resize-control \{ pointer-events: all; \}/, "cabeçalho, moldura e alças recebem o mouse");
});

test("paleta: botão Fase vira 'Desenhar fase' (alternável) quando já há desenho", () => {
  const canvas = readFileSync("src/components/WorkflowCanvas.tsx", "utf8");
  const pal = expandirPtBR(readFileSync("src/components/FerramentasCanvas.tsx", "utf8"));
  assert.match(pal, /"Desenhar fase"/);
  assert.match(pal, /aria-pressed=/);
  assert.match(canvas, /tipo === "raia" && cenario\.nodes\.length > 0/);
  assert.match(readFileSync("src/components/DesenhoFase.tsx", "utf8"), /data-testid="camada-desenhar-raia"/);
});
