import assert from "node:assert/strict";
import { test } from "node:test";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { usoDosSistemas } from "../src/lib/sistemas.ts";
import type { EtapaNode } from "../src/lib/tipos.ts";

function no(id: string, sistemaIds: string[], type?: string): EtapaNode {
  return { id, type, position: { x: 0, y: 0 }, data: {
    label: id, sistemaIds, cargoId: null, custoHoraManual: null,
    tempoMinutos: 0, frequenciaMensal: 10, modo: "automatica",
  } };
}

test("uso dos sistemas conta cada atividade e versão, deduplica vínculos e fluxos e preserva os dados", () => {
  const cliente = criarCliente("Cliente");
  cliente.sistemas = ["erp", "crm", "sem-uso"].map((id) => ({ id, nome: id, logo: null, custoMensal: 0, custoPorUso: null }));
  const primeiro = criarFluxo("Primeiro");
  primeiro.atual.nodes = [no("mesmo-id", ["erp", "erp", "crm"], "etapa"), no("legado", ["erp"])];
  primeiro.proposto = { nodes: [no("mesmo-id", ["erp"], "etapa")], edges: [] };
  const segundo = criarFluxo("Segundo");
  segundo.atual.nodes = [no("mesmo-id", ["erp"], "etapa")];
  cliente.fluxos = [primeiro, segundo];
  const antes = structuredClone(cliente);
  const usos = usoDosSistemas(cliente);
  assert.deepEqual(usos.get("erp"), { atual: 3, proposto: 1, total: 4, fluxos: 2 });
  assert.deepEqual(usos.get("crm"), { atual: 1, proposto: 0, total: 1, fluxos: 1 });
  assert.deepEqual(usos.get("sem-uso"), { atual: 0, proposto: 0, total: 0, fluxos: 0 });
  assert.deepEqual(cliente, antes);
});

test("uso dos sistemas ignora controle, raias, subprocessos e sistemas desconhecidos", () => {
  const cliente = criarCliente("Cliente");
  cliente.sistemas = [{ id: "erp", nome: "ERP", logo: null, custoMensal: 0, custoPorUso: null }];
  const fluxo = criarFluxo("Fluxo");
  fluxo.atual.nodes = [
    ...["inicio", "fim", "decisao", "raia", "subprocesso"].map((tipo) => no(tipo, ["erp"], tipo)),
    no("sem-sistema", [], "etapa"), no("desconhecido", ["inexistente"], "etapa"),
  ];
  cliente.fluxos = [fluxo];
  assert.deepEqual(usoDosSistemas(cliente).get("erp"), { atual: 0, proposto: 0, total: 0, fluxos: 0 });
  assert.equal(usoDosSistemas(cliente).has("inexistente"), false);
  assert.equal(usoDosSistemas({ sistemas: [], fluxos: [] }).size, 0);
  assert.deepEqual(usoDosSistemas({ sistemas: cliente.sistemas, fluxos: [] }).get("erp"), { atual: 0, proposto: 0, total: 0, fluxos: 0 });
});
