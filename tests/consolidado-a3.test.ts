import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expandirPtBR } from "./fontePtBR.ts";
import { premissasCenario } from "../src/lib/consolidado.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { ehAtividade } from "../src/lib/elementos.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import type { Cliente } from "../src/lib/tipos.ts";

// A3 — premissas do cálculo: só leitura do modelo; editar o R$/h do cargo recalcula pelas fórmulas de sempre.
const ler = (c: string) => expandirPtBR(readFileSync(new URL(c, import.meta.url), "utf8"));
function exemplo() {
  const cliente = criarDadosExemplo().clientes[0];
  return { cliente, fluxo: cliente.fluxos[0] };
}

test("premissas: lista só cargos usados (sem custo/hora próprio) e resume a frequência do cenário aberto", () => {
  const { cliente, fluxo } = exemplo();
  const p = premissasCenario([fluxo.atual], cliente);
  const ativ = fluxo.atual.nodes.filter(ehAtividade);
  const usados = new Set(ativ.filter((n) => n.data.custoHoraManual == null && n.data.cargoId).map((n) => n.data.cargoId));
  assert.deepEqual(new Set(p.cargos.map((c) => c.cargo.id)), usados);
  assert.equal(p.cargos.reduce((s, c) => s + c.atividades, 0), ativ.filter((n) => usados.has(n.data.cargoId)).length);
  const f = ativ.map((n) => n.data.frequenciaMensal).filter((x) => x > 0);
  assert.equal(p.frequencia.atividades, ativ.length);
  assert.equal(p.frequencia.min, Math.min(...f));
  assert.equal(p.frequencia.max, Math.max(...f));
  assert.ok(p.cargos.every((c) => c.fluxos >= 1));
});

test("premissas: custo/hora próprio não lista o cargo; outro cenário só soma cargos", () => {
  const { cliente, fluxo } = exemplo();
  const atual = { ...fluxo.atual, nodes: fluxo.atual.nodes.map((n) => (ehAtividade(n) ? { ...n, data: { ...n.data, custoHoraManual: 50 } } : n)) };
  const p = premissasCenario([atual], cliente);
  assert.equal(p.cargos.length, 0);
  assert.equal(p.comCustoProprio, atual.nodes.filter(ehAtividade).length);
  const p2 = premissasCenario([atual, fluxo.proposto!], cliente);
  assert.ok(p2.cargos.length > 0);
  assert.equal(p2.comCustoProprio, p.comCustoProprio, "custo próprio conta só no cenário aberto");
  assert.equal(p2.frequencia.atividades, p.frequencia.atividades);
});

test("editar o R$/h do cargo (cadastro Gente) recalcula o total pelas fórmulas existentes", () => {
  const { cliente, fluxo } = exemplo();
  const cargo = premissasCenario([fluxo.atual], cliente).cargos[0].cargo;
  const antes = resumoCenario(fluxo.atual, cliente);
  const novo: Cliente = { ...cliente, cargos: cliente.cargos.map((k) => (k.id === cargo.id ? { ...k, custoHora: k.custoHora * 2 } : k)) };
  const depois = resumoCenario(fluxo.atual, novo);
  const doCargo = antes.etapas.filter((e) => e.cargoNome === cargo.nome && e.origemCustoHora === "cargo").reduce((s, e) => s + e.pessoasMensal, 0);
  assert.ok(doCargo > 0);
  assert.ok(Math.abs(depois.totalMensal - antes.totalMensal - doCargo) < 0.01);
});

test("UI das premissas: recolhível, aviso de Gente, frequência editável, texto do relatório", () => {
  const ui = ler("../src/components/ConsolidadoFluxo.tsx");
  assert.match(ui, /<details data-testid="consolidado-premissas"/);
  assert.match(ui, /vale em todos os fluxos do cliente/);
  assert.match(ui, /Também editável na atividade e na Tabela/);
  assert.match(ui, /premissas-texto/);
  const canvas = ler("../src/components/WorkflowCanvas.tsx");
  assert.match(canvas, /premissas: texto/);
  assert.match(canvas, /cargos: c\.cargos\.map\(\(k\) => \(k\.id === cargoId \? \{ \.\.\.k, custoHora \}/);
  assert.doesNotMatch(ui, /volume de ciclos|horasMes:/i);
});
