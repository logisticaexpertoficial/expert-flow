import assert from "node:assert/strict";
import { test } from "node:test";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { usoDoCargo, usoDosCargos } from "../src/lib/gente.ts";
import type { EtapaNode } from "../src/lib/tipos.ts";

function no(id: string, cargoId: string | null, type?: string): EtapaNode {
  return {
    id, type, position: { x: 0, y: 0 },
    data: { label: id, cargoId, custoHoraManual: null, tempoMinutos: 10, frequenciaMensal: 1, sistemaIds: [], modo: "manual" },
  };
}

test("uso de cargos soma atividades de todos os fluxos e versões sem duplicar a contagem de fluxos", () => {
  const cliente = criarCliente("Cliente");
  cliente.cargos = ["analista", "gestor", "sem-uso"].map((id) => ({ id, nome: id, custoHora: 90 }));
  const primeiro = criarFluxo("Primeiro");
  primeiro.atual.nodes = [no("mesmo-id", "analista", "etapa"), no("legado", "analista"), no("gestao", "gestor", "etapa")];
  // Um custo manual sobrescrito não remove o vínculo com o cargo.
  primeiro.atual.nodes[0].data.custoHoraManual = 120;
  primeiro.proposto = { nodes: [no("mesmo-id", "analista", "etapa")], edges: [] };
  const segundo = criarFluxo("Segundo");
  segundo.atual.nodes = [no("mesmo-id", "analista", "etapa")];
  cliente.fluxos = [primeiro, segundo];
  const antes = structuredClone(cliente);
  const usos = usoDosCargos(cliente);
  assert.deepEqual(usos.get("analista"), { atual: 3, proposto: 1, total: 4, fluxos: 2 });
  assert.deepEqual(usos.get("gestor"), { atual: 1, proposto: 0, total: 1, fluxos: 1 });
  assert.deepEqual(usos.get("sem-uso"), { atual: 0, proposto: 0, total: 0, fluxos: 0 });
  assert.deepEqual(cliente, antes);
});

test("uso de cargos ignora elementos de controle, subprocessos e vínculos ausentes ou desconhecidos", () => {
  const cliente = criarCliente("Cliente");
  cliente.cargos = [{ id: "cargo", nome: "Cargo", custoHora: 0 }];
  const fluxo = criarFluxo("Fluxo");
  fluxo.atual.nodes = [
    ...["inicio", "fim", "decisao", "raia", "subprocesso"].map((tipo) => no(tipo, "cargo", tipo)),
    no("sem-cargo", null, "etapa"), no("desconhecido", "inexistente", "etapa"),
  ];
  cliente.fluxos = [fluxo];
  assert.deepEqual(usoDoCargo(cliente, "cargo"), { atual: 0, proposto: 0, total: 0, fluxos: 0 });
  assert.equal(usoDosCargos(cliente).has("inexistente"), false);
  assert.deepEqual(usoDoCargo(cliente, "inexistente"), { atual: 0, proposto: 0, total: 0, fluxos: 0 });
  assert.equal(usoDosCargos({ cargos: [], fluxos: [] }).size, 0);
  assert.deepEqual(usoDoCargo({ cargos: cliente.cargos, fluxos: [] }, "cargo"), { atual: 0, proposto: 0, total: 0, fluxos: 0 });
});
