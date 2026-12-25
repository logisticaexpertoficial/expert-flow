import assert from "node:assert/strict";
import { test } from "node:test";
import { comparativoCliente, resumoCliente } from "../src/lib/cliente.ts";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { criarElemento } from "../src/lib/elementos.ts";
import { dadosComposicaoCustos, dadosCustoPorFase, dadosPayback, dadosPonteEconomia, dadosRankingEconomia } from "../src/lib/graficosExecutivos.ts";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { novoRecurso } from "../src/lib/recursos.ts";
import { retornoDoInvestimento } from "../src/lib/retorno.ts";

function preparar() {
  const cliente = criarCliente("Depósito");
  cliente.sistemas = [{ id: "s", nome: "Gestão", logo: null, custoMensal: 30, custoPorUso: 5 }];
  cliente.recursos = [{ ...novoRecurso("r", 1), quantidade: 1, horasPrevistas: 1, custoHora: 40, modoCusto: "hora" }];
  const fluxo = criarFluxo("Entrada");
  cliente.fluxos.push(fluxo);
  const etapa = criarElemento("etapa", { x: 0, y: 0 }, fluxo.atual);
  Object.assign(etapa.data, { tempoMinutos: 60, frequenciaMensal: 1, custoHoraManual: 60, sistemaIds: ["s"], recursoIds: ["r"] });
  fluxo.atual.nodes.push(etapa);
  const proposto = structuredClone(fluxo.atual);
  fluxo.proposto = proposto;
  Object.assign(proposto.nodes[0].data, { tempoMinutos: 90, sistemaIds: [], recursoIds: [] });
  return { cliente, atual: fluxo.atual, proposto };
}

test("ponte fecha em centavos com aumentos, quedas e frações de centavo", () => {
  const { cliente, atual, proposto } = preparar();
  const ponte = () => dadosPonteEconomia(compararCenarios(atual, proposto, cliente));
  assert.deepEqual(ponte().degraus.map(d => d.valor), [3000, -500, -3000, -4000]);
  for (const taxa of [60, 19.99, 17.375]) {
    atual.nodes[0].data.custoHoraManual = taxa;
    const p = ponte();
    assert.equal(p.atual + p.degraus.reduce((s, d) => s + d.valor, 0), p.proposto);
    assert.equal(p.proposto, 9000);
  }
  assert.deepEqual(dadosPonteEconomia(compararCenarios(atual, atual, cliente)).degraus, []);
});

test("ponte separa o arredondamento sem alterar a mensalidade removida", () => {
  const { cliente, atual, proposto } = preparar();
  Object.assign(cliente.sistemas[0], { custoMensal: 50, custoPorUso: 0 });
  Object.assign(atual.nodes[0].data, { custoHoraManual: 100, tempoMinutos: 20, recursoIds: [] });
  Object.assign(proposto.nodes[0].data, { custoHoraManual: 100, tempoMinutos: 10 });

  const ponte = dadosPonteEconomia(compararCenarios(atual, proposto, cliente));
  assert.equal(ponte.atual, 8333);
  assert.deepEqual(ponte.degraus, [
    { nome: "Pessoas", inicio: 8333, fim: 6666, valor: -1667 },
    { nome: "Mensalidades", inicio: 6666, fim: 1666, valor: -5000 },
    { nome: "Arredondamento", inicio: 1666, fim: 1667, valor: 1 },
  ]);
  assert.equal(ponte.proposto, 1667);
  assert.equal(ponte.degraus.reduce((saldo, d) => saldo + d.valor, ponte.atual), ponte.proposto);
});

test("ranking ordena por magnitude e preserva o delta das atividades em Demais", () => {
  const { cliente, atual, proposto } = preparar();
  const c = compararCenarios(atual, proposto, cliente);
  const valores = [3, -20, 5, 7, 10, -4, 8, 0, 1, -2];
  c.etapas = valores.map((economiaMensal, i) => ({ ...c.etapas[0], nome: String(i), economiaMensal }));
  const itens = dadosRankingEconomia(c);
  assert.deepEqual(itens.map(i => i.valor), [-20, 10, 8, 7, 5, -4, 2]);
  assert.equal(itens.at(-1)?.nome, "Demais");
  assert.equal(itens.reduce((s, i) => s + i.valor, 0), valores.reduce((a, b) => a + b));
  assert.deepEqual(dadosRankingEconomia(compararCenarios(atual, atual, cliente)), []);
});

test("retorno cruza zero no mês exato e exige investimento e economia", () => {
  const r = retornoDoInvestimento(100, 30);
  const d = dadosPayback(100, 30);
  assert.ok(d && r.estado === "ok");
  assert.deepEqual(d.retorno, { mes: r.meses, saldo: 0 });
  assert.equal(d.rotulo, "3,4 meses");
  assert.deepEqual([...d.pontos()].map(p => p.saldo), [-100, -70, -40, -10, 20, 50, 80]);
  assert.equal(dadosPayback(0, 20), null);
  assert.equal(dadosPayback(undefined, 20), null);
  assert.equal(dadosPayback(100, -1), null);
  assert.equal(dadosPayback(100, 0), null);
});

test("composição do fluxo e do cliente conta o filho e os custos compartilhados uma vez", () => {
  const { cliente, atual, proposto } = preparar();
  const filho = criarFluxo("Filho");
  filho.atual = structuredClone(atual);
  filho.atual.nodes[0].id = "filho";
  cliente.fluxos.push(filho);
  const sub = criarElemento("subprocesso", { x: 0, y: 300 }, atual);
  sub.data.fluxoRefId = filho.id;
  atual.nodes.push(sub);
  const c = compararCenarios(atual, proposto, cliente);
  const cmp = comparativoCliente(cliente);
  const barras = dadosComposicaoCustos(cmp.totais.atual, cmp.totais.proposto);
  assert.deepEqual(barras.map(b => b.total), [200, 225]);
  assert.deepEqual(barras[0].fatias.map(f => f.percentual), [60, 20, 20]);
  assert.equal(resumoCliente(cliente).somaSemDeduplicar, 335);
  assert.deepEqual(dadosComposicaoCustos(c.atual), [barras[0]]);
  // v0.12.1: os equipamentos usam o mesmo arredondamento do "Custo por modo" (17,8%); a sobra fica em outra parcela.
  assert.deepEqual(barras[1].fatias.map(f => Math.round(f.percentual * 10)), [666, 178, 156]);
  for (const b of barras) {
    assert.equal(b.fatias.reduce((s, f) => s + f.valor, 0), b.total);
    assert.equal(b.fatias.reduce((s, f) => s + Math.round(f.percentual * 10), 0), 1000);
  }
});

test("fases exigem atividades e comparam apenas o custo direto", () => {
  const { cliente, atual, proposto } = preparar();
  assert.deepEqual(dadosCustoPorFase(atual, proposto, cliente), []);
  const fase = criarElemento("raia", { x: 0, y: 0 }, atual);
  atual.nodes.push(fase);
  proposto.nodes.push(fase);
  assert.deepEqual(dadosCustoPorFase(atual, proposto, cliente), []);
  atual.nodes[0].raiaId = proposto.nodes[0].raiaId = fase.id;
  assert.deepEqual(dadosCustoPorFase(atual, proposto, cliente), [{ nome: fase.data.label, atual: 65, proposto: 90 }]);
});
