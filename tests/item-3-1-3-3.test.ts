import { test } from "node:test";
import assert from "node:assert/strict";
import { iniciaisCargo, identidadeCargo } from "../src/lib/coresCargo.ts";
import { passagensEntreCargos } from "../src/lib/handoffs.ts";
import { consolidarCenario, diagnosticoCenario } from "../src/lib/consolidado.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { criarElemento } from "../src/lib/elementos.ts";
import type { Cenario } from "../src/lib/tipos.ts";
const cargos = [{ id: "a", nome: "Vendedor Comercial", custoHora: 0 }, { id: "b", nome: "Financeiro", custoHora: 0 }];
function desenho() {
  const c: Cenario = { nodes: [], edges: [] };
  const a = criarElemento("etapa", { x: 0, y: 0 }, c);
  const b = criarElemento("etapa", { x: 300, y: 0 }, c);
  a.id = "a"; b.id = "b";
  a.data = { ...a.data, tempoMinutos: 0, cargoId: "a" };
  b.data = { ...b.data, tempoMinutos: 0, cargoId: "b" };
  c.nodes = [a, b]; c.edges = [{ id: "ab", source: "a", target: "b" }];
  return c;
}
test("iniciais e identidade estável pela ordem cadastral", () => {
  assert.equal(iniciaisCargo(" Vendedor Comercial "), "VC");
  assert.equal(iniciaisCargo("Analista Financeiro Sênior"), "AF");
  assert.deepEqual(identidadeCargo("a", cargos), identidadeCargo("a", structuredClone(cargos)));
  assert.notEqual(identidadeCargo("a", cargos).cor, identidadeCargo("b", cargos).cor);
  assert.equal(identidadeCargo(null, cargos).iniciais, "?");
});
test("handoff direto, mesmo cargo e decisão intermediária com ciclo", () => {
  const c = desenho();
  assert.equal(passagensEntreCargos(c, cargos).filter((p) => p.handoff).length, 1);
  c.nodes[1].data.cargoId = "a";
  assert.equal(passagensEntreCargos(c, cargos).filter((p) => p.handoff).length, 0);
  c.nodes[1].data.cargoId = "b";
  const d = criarElemento("decisao", { x: 150, y: 0 }, c); d.id = "d"; c.nodes.push(d);
  c.edges = [{ id: "ad", source: "a", target: "d" }, { id: "db", source: "d", target: "b" }, { id: "dd", source: "d", target: "d" }];
  const p = passagensEntreCargos(c, cargos);
  assert.equal(p.length, 1); assert.equal(p[0].handoff, true);
  assert.deepEqual(p[0].arestaIds, ["ad", "db"]);
  c.nodes[1].data.cargoId = null;
  assert.equal(passagensEntreCargos(c, cargos)[0].semCargo, true);
});
test("diagnóstico sem custo e sem tempo preserva contagens; fase pelo vínculo do cabeçalho", () => {
  const c = desenho(); const ctx = { cargos, sistemas: [] };
  const d = criarElemento("decisao", { x: 0, y: 0 }, c); c.nodes.push(d);
  let diag = diagnosticoCenario(c, ctx);
  assert.equal(diag.atividades, 2); assert.equal(diag.decisoes, 1); assert.equal(diag.handoffs, 1);
  assert.equal(diag.leadTimeMinutos, null); assert.equal(diag.maisCara, null);
  const f = criarElemento("raia", { x: 0, y: 0 }, c); f.id = "f";
  const g = structuredClone(f); g.id = "g"; c.nodes.push(f, g);
  c.nodes[0].raiaId = "f"; c.nodes[0].data.tempoMinutos = 20;
  c.nodes[1].raiaId = "g"; c.nodes[1].data.tempoMinutos = 40;
  diag = diagnosticoCenario(c, ctx);
  assert.equal(diag.leadTimeMinutos, 60); assert.equal(diag.faseMaisDemorada?.faseId, "g");
  assert.equal(diag.porFase[1].semTempo, 0);
});
test("diagnóstico e apresentação não alteram consolidado nem resumo do exemplo", () => {
  const cliente = criarDadosExemplo().clientes[0];
  for (const fluxo of cliente.fluxos) for (const c of [fluxo.atual, fluxo.proposto].filter((c): c is Cenario => !!c)) {
    const antes = structuredClone(consolidarCenario(c, cliente));
    const resumo = structuredClone(resumoCenario(c, cliente));
    const modelo = structuredClone(c);
    diagnosticoCenario(c, cliente); passagensEntreCargos(c, cliente.cargos);
    assert.deepEqual(consolidarCenario(c, cliente), antes);
    assert.deepEqual(resumoCenario(c, cliente), resumo);
    assert.equal(antes.totalMensal, resumo.totalMensal);
    assert.deepEqual(c, modelo);
  }
});
