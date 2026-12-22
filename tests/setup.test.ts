import assert from "node:assert/strict";
import { test } from "node:test";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { estadoSetup } from "../src/lib/setup.ts";

test("setup prioriza Gente e depois Sistemas, independentemente dos fluxos", () => {
  const cliente = criarCliente("Cliente");
  assert.deepEqual(estadoSetup(cliente), {
    cargos: 0, sistemas: 0, fluxos: 0, completo: false, abaPendente: "gente",
  });
  cliente.cargos.push({ id: "cargo", nome: "Analista", custoHora: 0 });
  assert.deepEqual(estadoSetup(cliente), {
    cargos: 1, sistemas: 0, fluxos: 0, completo: false, abaPendente: "sistemas",
  });
  cliente.sistemas.push({ id: "sistema", nome: "ERP", logo: null, custoMensal: 0, custoPorUso: null });
  assert.deepEqual(estadoSetup(cliente), {
    cargos: 1, sistemas: 1, fluxos: 0, completo: true, abaPendente: null,
  });
  cliente.cargos = [];
  assert.equal(estadoSetup(cliente).abaPendente, "gente");
});

test("setup conta cadastros e fluxos, sem duplicar cenários nem alterar o cliente", () => {
  const cliente = criarCliente("Cliente");
  cliente.cargos = ["a", "b"].map((id) => ({ id, nome: id, custoHora: 0 }));
  cliente.sistemas = ["a", "b", "c"].map((id) => ({ id, nome: id, logo: null, custoMensal: 0, custoPorUso: null }));
  const fluxo = criarFluxo("Fluxo");
  fluxo.proposto = { nodes: [], edges: [] };
  cliente.fluxos = [fluxo, criarFluxo("Outro fluxo")];
  const antes = structuredClone(cliente);
  assert.deepEqual(estadoSetup(cliente), {
    cargos: 2, sistemas: 3, fluxos: 2, completo: true, abaPendente: null,
  });
  assert.deepEqual(cliente, antes);
  cliente.sistemas = [];
  assert.equal(estadoSetup(cliente).abaPendente, "sistemas");
});
