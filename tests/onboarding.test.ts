import assert from "node:assert/strict";
import { test } from "node:test";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { clienteTemFluxoDesenhado, estadoOnboarding } from "../src/lib/onboarding.ts";
import type { EtapaNode } from "../src/lib/tipos.ts";

const no: EtapaNode = {
  id: "inicio", type: "inicio", position: { x: 0, y: 0 },
  data: { label: "Início", tempoMinutos: 0, frequenciaMensal: 0, cargoId: null, custoHoraManual: null, sistemaIds: [], modo: "manual" },
};

test("onboarding acompanha os três passos sem concluir com fluxo vazio", () => {
  const cliente = criarCliente("Cliente");
  assert.deepEqual(estadoOnboarding(cliente, null), {
    passos: [false, false, false], concluidos: 0, completo: false, visivel: true,
  });
  cliente.cargos.push({ id: "cargo", nome: "Analista", custoHora: 0 });
  assert.deepEqual(estadoOnboarding(cliente, null).passos, [true, false, false]);
  cliente.sistemas.push({ id: "erp", nome: "ERP", logo: null, custoMensal: 0, custoPorUso: null });
  cliente.fluxos.push(criarFluxo("Processo"));
  assert.equal(estadoOnboarding(cliente, null).concluidos, 2);
  cliente.fluxos[0].atual.nodes.push(no);
  const antes = structuredClone(cliente);
  assert.deepEqual(estadoOnboarding(cliente, null), {
    passos: [true, true, true], concluidos: 3, completo: true, visivel: false,
  });
  assert.deepEqual(cliente, antes);
});

test("clienteTemFluxoDesenhado: só conta fluxo com desenho no Atual ou no Proposto", () => {
  assert.equal(clienteTemFluxoDesenhado(null), false);
  const cliente = criarCliente("Cliente");
  assert.equal(clienteTemFluxoDesenhado(cliente), false, "sem fluxo");
  const fluxo = criarFluxo("Processo");
  cliente.fluxos.push(fluxo);
  assert.equal(clienteTemFluxoDesenhado(cliente), false, "fluxo vazio");
  fluxo.proposto = { nodes: [no], edges: [] };
  assert.equal(clienteTemFluxoDesenhado(cliente), true, "desenho só no Proposto");
  fluxo.proposto = null;
  fluxo.atual.nodes.push(no);
  assert.equal(clienteTemFluxoDesenhado(cliente), true, "desenho no Atual");
  assert.equal(clienteTemFluxoDesenhado(cliente), estadoOnboarding(cliente, null).passos[2], "mesma regra do passo 3");
});

test("preferência do navegador impede repetição inclusive em cliente vazio", () => {
  const vazio = criarCliente("Outro cliente");
  for (const registro of ["dispensado", "concluido"] as const) {
    assert.equal(estadoOnboarding(vazio, registro).visivel, false);
  }
  assert.equal(estadoOnboarding(null, null).visivel, false);
  assert.equal(estadoOnboarding(vazio, null).visivel, true);
});

test("progresso pertence ao cliente ativo, inclui desenho no Proposto e regride ao excluir", () => {
  const cliente = criarCliente("Cliente");
  const fluxo = criarFluxo("Processo");
  fluxo.proposto = { nodes: [no], edges: [] };
  cliente.fluxos.push(fluxo);
  assert.deepEqual(estadoOnboarding(cliente, null).passos, [false, false, true]);
  assert.deepEqual(estadoOnboarding(criarCliente("Novo"), null).passos, [false, false, false]);
  cliente.fluxos = [];
  assert.equal(estadoOnboarding(cliente, null).concluidos, 0);
});

test("cliente com fluxo e sem cargos → banner invisível, sem registrar conclusão; volta se o fluxo for excluído", () => {
  const cliente = criarCliente("Cliente");
  const fluxo = criarFluxo("Processo");
  cliente.fluxos.push(fluxo);
  assert.equal(estadoOnboarding(cliente, null).visivel, true, "fluxo vazio não conta");
  fluxo.atual.nodes.push(no);
  assert.deepEqual(estadoOnboarding(cliente, null), {
    passos: [false, false, true], concluidos: 1, completo: false, visivel: false,
  });
  cliente.cargos.push({ id: "cargo", nome: "Analista", custoHora: 0 });
  assert.equal(estadoOnboarding(cliente, null).visivel, false);
  assert.equal(estadoOnboarding(cliente, null).completo, false, "não registra como concluído");
  cliente.fluxos = [];
  assert.equal(estadoOnboarding(cliente, null).visivel, true);
});
