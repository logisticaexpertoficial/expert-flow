import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { calcularCustoHora } from "../src/lib/custoHora.ts";
import { lerCampo, MAXIMO } from "../src/lib/limitesNumericos.ts";
import { criarFluxo } from "../src/lib/operacoes.ts";
import { criarElemento } from "../src/lib/elementos.ts";
import { haEspacoPara, posicaoLivre, tamanhoNovo } from "../src/lib/posicaoNova.ts";
import { expandirPtBR } from "./fontePtBR.ts";

const ler = (f: string) => expandirPtBR(readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"));

test("subprocesso novo nasce perto do centro da tela, sem cobrir ninguém", () => {
  const cenario = criarFluxo("F").atual;
  const centro = { x: 3000, y: 1500 };
  cenario.nodes = [criarElemento("etapa", { x: 2900, y: 1450 }, cenario)];
  const { posicao } = posicaoLivre(cenario, "subprocesso", { centroTela: centro });
  const t = tamanhoNovo("subprocesso");
  assert.ok(Math.hypot(posicao.x + t.largura / 2 - centro.x, posicao.y + t.altura / 2 - centro.y) < 300, JSON.stringify(posicao));
  assert.ok(haEspacoPara(cenario, "subprocesso", posicao));
});

test("com fase, o elemento novo fica dentro dela e perto do que está à vista", () => {
  const cenario = criarFluxo("F").atual;
  const fase = criarElemento("raia", { x: 0, y: 0 }, cenario);
  fase.style = { width: 4000, height: 400 };
  cenario.nodes = [fase];
  const r = posicaoLivre(cenario, "subprocesso", { centroTela: { x: 3000, y: 200 } });
  assert.equal(r.faseId, fase.id);
  assert.ok(Math.abs(r.posicao.x + tamanhoNovo("subprocesso").largura / 2 - 3000) < 100, JSON.stringify(r.posicao));
});

test("calculadora de custo/hora: negativos e exageros têm mensagem; a conta não muda", () => {
  assert.match(lerCampo("-1", MAXIMO.salarioMensal).erro!, /negativo/);
  assert.match(lerCampo("1.000.001", MAXIMO.salarioMensal).erro!, /máximo é 1\.000\.000/);
  assert.match(lerCampo("301", MAXIMO.encargosPercentual).erro!, /máximo é 300/);
  assert.match(lerCampo("745", MAXIMO.horasPorMes).erro!, /máximo é 744/);
  assert.equal(calcularCustoHora(2200, 50, 220), 15);
});

test("o brilho (Sparkles) no topo é só da IA; Sugestões usa a lâmpada", () => {
  assert.doesNotMatch(ler("components/BarraFluxo.tsx"), /Sparkles/);
  assert.match(ler("components/BarraFluxo.tsx"), /<Lightbulb /);
  assert.match(ler("components/BotaoIA.tsx"), /<Sparkles /);
  assert.doesNotMatch(ler("components/FerramentasCanvas.tsx"), /\(offline\)/);
});
