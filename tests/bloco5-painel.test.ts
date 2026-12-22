import { test } from "node:test";
import assert from "node:assert/strict";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { criarElemento } from "../src/lib/elementos.ts";
import { custoEtapa } from "../src/lib/custos.ts";
import { formulaPremissa, outrosFluxosPorSistema, textoCompartilhamento } from "../src/lib/bloco5-painel.ts";

function preparar() {
  const cliente = criarCliente("Cliente");
  cliente.sistemas = [{ id: "s", nome: "Sistema", logo: null, custoMensal: 100, custoPorUso: 2 }];
  const fluxos = ["Principal", "Segundo", "Terceiro"].map(criarFluxo);
  cliente.fluxos = fluxos;
  for (const fluxo of fluxos) {
    fluxo.atual = { nodes: [], edges: [] };
    const no = criarElemento("etapa", { x: 0, y: 0 }, fluxo.atual);
    Object.assign(no.data, { sistemaIds: ["s", "s", "inexistente"], tempoMinutos: 30, frequenciaMensal: 10, custoHoraManual: 60 });
    fluxo.atual.nodes.push(no);
  }
  return { cliente, fluxos };
}

test("Bloco 5: conta outros fluxos uma vez, mesmo com repetições e Atual/Proposto", () => {
  const { cliente, fluxos: [principal, segundo] } = preparar();
  segundo.proposto = structuredClone(segundo.atual);
  segundo.atual.nodes.push(structuredClone(segundo.atual.nodes[0]));
  const antes = structuredClone(cliente);
  assert.equal(outrosFluxosPorSistema(cliente, principal.id).get("s"), 2);
  assert.equal(outrosFluxosPorSistema(cliente, principal.id).has("inexistente"), false);
  assert.deepEqual(cliente, antes);
});

test("Bloco 5: inclui uso somente no Proposto e em subprocessos, tolera ciclos e referências ausentes", () => {
  const { cliente, fluxos: [principal, segundo, terceiro] } = preparar();
  segundo.proposto = structuredClone(segundo.atual);
  segundo.atual.nodes = [];
  terceiro.atual.nodes = [];
  const sub = criarElemento("subprocesso", { x: 0, y: 0 }, terceiro.atual);
  sub.data.fluxoRefId = segundo.id;
  terceiro.atual.nodes.push(sub);
  // No Atual, o segundo não usa o sistema; no Proposto do pai, herda o Proposto do filho.
  terceiro.proposto = structuredClone(terceiro.atual);
  const ciclo = criarElemento("subprocesso", { x: 0, y: 0 }, segundo.proposto!);
  ciclo.data.fluxoRefId = terceiro.id;
  segundo.proposto!.nodes.push(ciclo);
  const ausente = structuredClone(sub); ausente.id = "ausente"; ausente.data.fluxoRefId = "excluido";
  terceiro.atual.nodes.push(ausente);
  assert.equal(outrosFluxosPorSistema(cliente, principal.id).get("s"), 2);
  assert.equal(outrosFluxosPorSistema({ ...cliente, fluxos: [principal] }, principal.id).size, 0);
});

test("Bloco 5: fórmula apresenta custo direto do card, incluindo uso e taxa sobrescrita", () => {
  const { cliente, fluxos: [principal] } = preparar();
  const custo = custoEtapa(principal.atual.nodes[0], cliente);
  assert.equal(custo.mensal, 320);
  const formula = formulaPremissa(custo);
  assert.match(formula, /60,00\/h × \(30 min ÷ 60\) × 10 vezes\/mês/);
  assert.match(formula, /20,00 de sistemas por uso\/mês = R\$\s320,00 de custo direto\/mês/);
  const zero = formulaPremissa({ custoHora: 0, tempoMinutos: 0, frequenciaMensal: 0, usoMensal: 0, mensal: 0 });
  assert.doesNotMatch(zero, /NaN|Infinity/);
});

test("Bloco 5: legenda distingue zero, singular e plural", () => {
  assert.equal(textoCompartilhamento(0), "sem uso em outros fluxos");
  assert.equal(textoCompartilhamento(1), "também em 1 fluxo");
  assert.equal(textoCompartilhamento(2), "também em 2 fluxos");
});
