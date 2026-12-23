import { test } from "node:test";
import assert from "node:assert/strict";
import { caminhoArredondado, colisoes, limparPontos, obstaculosProximos, posicaoRotulo, rotaOrtogonal, type Caixa } from "../src/lib/rotaAresta.ts";
import { grupoQueCabe } from "../src/lib/visibilidade.ts";
import { ehNomePadrao } from "../src/lib/elementos.ts";
import { formatarMoedaParaCampo } from "../src/lib/formato.ts";
import { ALTURA_CAIXA, layoutDesenho } from "../src/lib/desenho.ts";
import { pendenciasDeEntrega } from "../src/lib/prontidaoEntrega.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";

// Ajustes visuais do reteste de 23/12 (aba "Reteste v0.10.3" do relatório de teste).

const card = (x: number, y: number, w = 208, h = 84): Caixa => ({ left: x, top: y, right: x + w, bottom: y + h });

test("ligação: entre dois cards lado a lado continua reta", () => {
  const a = card(0, 0), b = card(300, 0);
  const pontos = rotaOrtogonal({ x: 208, y: 42 }, "right", { x: 300, y: 42 }, "left", [], a, b);
  assert.deepEqual(pontos, [{ x: 208, y: 42 }, { x: 300, y: 42 }]);
});

test("ligação: retorno não passa por cima dos cards do meio e fica a pelo menos 16 px deles", () => {
  // Retorno da decisão (saída por baixo) para o primeiro card (entrada pela esquerda), com 3 cards no caminho.
  const primeiro = card(0, 0), meio = [card(300, 0), card(600, 0), card(600, 130)], decisao = card(900, 0, 104, 104);
  const origem = { x: 952, y: 104 }, destino = { x: 0, y: 42 };
  const pontos = rotaOrtogonal(origem, "bottom", destino, "left", meio, decisao, primeiro);
  assert.equal(colisoes(pontos, meio, decisao, primeiro), 0);
  for (let i = 1; i < pontos.length; i++) {
    const a = pontos[i - 1], b = pontos[i];
    if (a.y !== b.y) continue;
    for (const c of meio) {
      const cruzaX = Math.max(a.x, b.x) > c.left && Math.min(a.x, b.x) < c.right;
      if (cruzaX) assert.ok(a.y <= c.top - 16 || a.y >= c.bottom + 16, `trecho y=${a.y} encosta no card ${JSON.stringify(c)}`);
    }
  }
  // Só ângulos retos.
  for (let i = 1; i < pontos.length; i++) assert.ok(pontos[i].x === pontos[i - 1].x || pontos[i].y === pontos[i - 1].y);
});

test("ligação: desvia de um card que está no meio do degrau", () => {
  const a = card(0, 0), b = card(600, 200), obstaculo = card(300, 60, 208, 160);
  const pontos = rotaOrtogonal({ x: 208, y: 42 }, "right", { x: 600, y: 242 }, "left", [obstaculo], a, b);
  assert.equal(colisoes(pontos, [obstaculo], a, b), 0);
});

test("rótulo da ligação sai de cima dos cards", () => {
  // Trecho horizontal comprido passando rente à base de um card: o meio dele cai sobre o card.
  const pontos = [{ x: 0, y: 100 }, { x: 0, y: 140 }, { x: 600, y: 140 }, { x: 600, y: 100 }];
  const lancar = card(250, 40, 208, 92);
  const p = posicaoRotulo(pontos, [lancar], 40, 24);
  const caixa = { left: p.x - 20, right: p.x + 20, top: p.y - 12, bottom: p.y + 12 };
  const encosta = caixa.left < lancar.right && caixa.right > lancar.left && caixa.top < lancar.bottom && caixa.bottom > lancar.top;
  assert.equal(encosta, false);
});

test("traçado: limpa pontos repetidos e retos, arredonda os cantos e filtra cards distantes", () => {
  assert.deepEqual(limparPontos([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 5 }]), [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 5 }]);
  assert.match(caminhoArredondado([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }], 10), /^M 0,0 L 90,0 Q 100,0 100,10 L 100,100$/);
  assert.deepEqual(obstaculosProximos([card(0, 0), card(5000, 5000)], { x: 0, y: 0 }, { x: 300, y: 0 }), [card(0, 0)]);
});

test("ao abrir o painel, o vizinho do card selecionado entra na vista quando cabe", () => {
  const area = { left: 0, top: 0, right: 1000, bottom: 700 };
  const aprovar = card(700, 300), fim = card(1000, 314, 56, 56);
  assert.deepEqual(grupoQueCabe(aprovar, [fim], area, 24), { left: 700, top: 300, right: 1056, bottom: 384 });
  // Vizinho longe demais para caber junto: fica só o card.
  assert.deepEqual(grupoQueCabe(aprovar, [card(3000, 300)], area, 24), aprovar);
});

test("nome padrão de elemento novo é reconhecido para vir selecionado", () => {
  for (const nome of ["Atividade 7", "Decisão", "Subprocesso", "Nova fase", "Nova fase 3"]) assert.equal(ehNomePadrao(nome), true, nome);
  for (const nome of ["Registrar avaria", "Atividade de conferência", "Início", "Fim"]) assert.equal(ehNomePadrao(nome), false, nome);
});

test("valores em R$ nos campos aparecem com 2 casas", () => {
  assert.equal(formatarMoedaParaCampo(12.5), "12,50");
  assert.equal(formatarMoedaParaCampo(27.0454545455), "27,05");
  assert.equal(formatarMoedaParaCampo(15000), "15.000,00");
  assert.equal(formatarMoedaParaCampo(null), "");
});

test("relatório: card de atividade usa a altura do conteúdo, não a medida (maior) do canvas", () => {
  const atual = criarDadosExemplo().clientes[0].fluxos[0].atual;
  const alto = { ...atual, nodes: atual.nodes.map((n) => n.type === "etapa" ? { ...n, height: 160 } : n) };
  const d = layoutDesenho(alto);
  for (const f of d.formas.filter((x) => x.tipo === "etapa")) assert.equal(f.altura, f.tituloForma.altura);
  assert.ok(d.formas.filter((x) => x.tipo === "etapa").every((f) => f.altura < 160));
  assert.ok(d.formas.some((f) => f.altura === ALTURA_CAIXA));
});

test("antes de entregar: pontos abertos do desenho entram na lista", () => {
  const dados = criarDadosExemplo();
  const cliente = dados.clientes[0];
  const fluxo = cliente.fluxos[0];
  const quebrado = { ...fluxo, nome: fluxo.nome.replace(/^\[RASCUNHO\]\s*/, ""), atual: { ...fluxo.atual, edges: fluxo.atual.edges.slice(1) } };
  const ids = pendenciasDeEntrega(quebrado, cliente).map((p) => p.id);
  assert.ok(ids.includes("desenho"), JSON.stringify(ids));
  const texto = pendenciasDeEntrega(quebrado, cliente).find((p) => p.id === "desenho")!.texto;
  assert.match(texto, /do desenho (está aberto|estão abertos)/);
});
