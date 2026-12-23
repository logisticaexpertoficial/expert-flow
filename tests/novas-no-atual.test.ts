import { test } from "node:test";
import assert from "node:assert/strict";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { dispensarNovas, incluirNovasNoProposto, marcarNovas, novasSoNoAtual } from "../src/lib/novasNoAtual.ts";
import { criarProposto } from "../src/lib/operacoes.ts";
import { nomeSemRascunho, pendenciasDeEntrega } from "../src/lib/prontidaoEntrega.ts";
import { validarClientes } from "../src/lib/validacao.ts";
import type { EtapaNode, Fluxo } from "../src/lib/tipos.ts";

const cliente = criarDadosExemplo().clientes[0];
const igual = (): Fluxo => criarProposto({ ...cliente.fluxos[0], proposto: null });
const nova = (id: string): EtapaNode => ({
  id, type: "etapa", position: { x: 0, y: 900 },
  data: { label: "Atividade nova", tempoMinutos: 60, frequenciaMensal: 100, cargoId: cliente.cargos[0].id, custoHoraManual: null, sistemaIds: [], modo: "manual" },
});
const comNova = (): Fluxo => {
  const f = igual();
  const origem = f.atual.nodes.find((n) => n.type === "etapa")!.id;
  const depois = { nodes: [...f.atual.nodes, nova("n1")], edges: [...f.atual.edges, { id: "l1", source: origem, target: "n1" }] };
  return { ...f, atual: marcarNovas(f.atual, depois) };
};
const economia = (f: Fluxo) => compararCenarios(f.atual, f.proposto!, cliente).resultadoLiquidoMensal;

test("atividade criada no Atual depois do Proposto é apontada e, ao incluir, deixa de virar economia", () => {
  const f = comNova();
  assert.deepEqual(novasSoNoAtual(f).map((n) => n.id), ["n1"]);
  assert.ok(economia(f) > 0, "premissa: hoje conta como economia");
  const incluido = incluirNovasNoProposto(f);
  assert.ok(Math.abs(economia(incluido)) < 0.005);
  assert.deepEqual(novasSoNoAtual(incluido), []);
  assert.ok(incluido.proposto!.edges.some((e) => e.id === "l1"));
  assert.equal(f.proposto!.nodes.length + 1, incluido.proposto!.nodes.length, "o fluxo original não muda");
});

test("dispensar mantém os números e para de avisar; criar o Proposto não deixa marcas", () => {
  const f = comNova();
  const dispensado = dispensarNovas(f);
  assert.deepEqual(novasSoNoAtual(dispensado), []);
  assert.equal(economia(dispensado), economia(f));
  const recriado = criarProposto({ ...f, proposto: null });
  assert.ok(![...recriado.atual.nodes, ...recriado.proposto!.nodes].some((n) => n.data.aposProposto));
});

test("a marca sobrevive ao salvar e recarregar; sem Proposto nada é apontado", () => {
  const f = comNova();
  const r = validarClientes([{ ...cliente, fluxos: [f] }]);
  assert.ok(r.ok);
  assert.equal(novasSoNoAtual(r.valor[0].fluxos[0]).length, 1);
  assert.deepEqual(novasSoNoAtual({ ...f, proposto: null }), []);
});

test("marcarNovas não recria o cenário quando nada foi criado", () => {
  const f = igual();
  assert.equal(marcarNovas(f.atual, f.atual), f.atual);
});

test("pendências de entrega: nome em rascunho, custo incompleto e novas só no Atual", () => {
  // O fluxo de exemplo não tem Início nem Fim: desde o reteste de 23/12 isso também aparece antes de entregar.
  assert.deepEqual(pendenciasDeEntrega(igual(), cliente).map((p) => p.id), ["desenho"]);
  assert.match(pendenciasDeEntrega(igual(), cliente)[0].texto, /^2 pontos do desenho/);
  const f = comNova();
  f.nome = "[RASCUNHO] Expedição";
  f.proposto!.nodes = f.proposto!.nodes.map((n, i) => (n.type === "etapa" && i ? { ...n, data: { ...n.data, tempoMinutos: 0, modo: "manual" } } : n));
  assert.deepEqual(pendenciasDeEntrega(f, cliente).map((p) => p.id), ["rascunho", "desenho", "custos", "novas"]);
  assert.equal(nomeSemRascunho(f.nome), "Expedição");
  assert.equal(nomeSemRascunho("Expedição"), "Expedição");
});
