import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expandirPtBR } from "./fontePtBR.ts";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { consolidarCenario, deltasAtividades, diagnosticoCenario } from "../src/lib/consolidado.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";

// A2 — painel consolidado por cenário: só derivação de resumoCenario/compararCenarios.
const perto = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≈ ${b}`);
const ler = (c: string) => expandirPtBR(readFileSync(new URL(c, import.meta.url), "utf8"));
function exemplo() {
  const cliente = criarDadosExemplo().clientes[0];
  return { cliente, fluxo: cliente.fluxos[0] };
}

test("diagnóstico sem proposto: mais cara = topo do ranking; mais demorada pelo tempo por execução", () => {
  const { cliente, fluxo } = exemplo();
  const r = resumoCenario(fluxo.atual, cliente);
  const d = diagnosticoCenario(fluxo.atual, cliente, "atual");
  assert.equal(d.maisCara?.nome, r.ranking[0].nome);
  perto(d.maisCara!.mensal, r.ranking[0].mensal);
  const maxTempo = Math.max(...r.etapas.map((e) => e.tempoMinutos));
  assert.equal(d.maisDemorada?.tempoMinutos, maxTempo);
});

test("diagnóstico: cargos somam o custo de gente e sistemas a mensalidade + uso, em % do total", () => {
  const { cliente, fluxo } = exemplo();
  for (const cen of [fluxo.atual, fluxo.proposto!]) {
    const r = resumoCenario(cen, cliente);
    const d = diagnosticoCenario(cen, cliente);
    perto(d.porCargo.reduce((s, f) => s + f.mensal, 0), r.pessoasMensal);
    // Sem subprocessos no exemplo: mensalidade + uso fecham com sistemasMensal + usoMensal.
    perto(d.porSistema.reduce((s, f) => s + f.mensal, 0), r.sistemasMensal + r.usoMensal);
    for (const f of [...d.porCargo, ...d.porSistema]) perto(f.percentual, (f.mensal / r.totalMensal) * 100);
    assert.ok(d.porCargo.every((f, i, a) => i === 0 || a[i - 1].mensal >= f.mensal), "maior primeiro");
  }
});

test("economia do consolidado = resultado líquido do comparativo (R$ e %)", () => {
  const { cliente, fluxo } = exemplo();
  const comp = compararCenarios(fluxo.atual, fluxo.proposto!, cliente);
  const noAtual = consolidarCenario(fluxo.atual, cliente, { cenario: fluxo.proposto!, nome: "proposto" }).comparacao!;
  const noProposto = consolidarCenario(fluxo.proposto!, cliente, { cenario: fluxo.atual, nome: "atual" }).comparacao!;
  perto(noAtual.economiaMensal, comp.resultadoLiquidoMensal);
  perto(noProposto.economiaMensal, comp.resultadoLiquidoMensal);
  perto(noProposto.percentual!, (comp.resultadoLiquidoMensal / comp.atual.totalMensal) * 100);
  assert.equal(consolidarCenario(fluxo.atual, cliente, null).comparacao, null);
});

test("delta por atividade vem de compararCenarios: sem 'igual' nem 'removida'; delta = −economia", () => {
  const { cliente, fluxo } = exemplo();
  const comp = compararCenarios(fluxo.atual, fluxo.proposto!, cliente);
  const m = deltasAtividades(fluxo.atual, fluxo.proposto!, cliente);
  assert.deepEqual([...m.keys()].sort(), ["excecoes", "lancar"]);
  assert.equal(m.get("excecoes")?.status, "nova");
  perto(m.get("lancar")!.delta, -comp.etapas.find((e) => e.id === "lancar")!.economiaMensal);
  perto(m.get("excecoes")!.delta, 1066.67 + 20);
});

test("UI: card com destaque de economia, diagnóstico e CTA de criar proposto; selo de delta no card", () => {
  const card = ler("../src/components/ConsolidadoFluxo.tsx");
  for (const t of ["consolidado-comparacao", "consolidado-diagnostico", "consolidado-criar-proposto", "diag-por-cargo", "diag-por-sistema"])
    assert.ok(card.includes(`data-testid="${t}"`), t);
  assert.match(card, /Criar cenário proposto a partir do atual/);
  assert.doesNotMatch(card, /[Aa]provad|[Rr]ascunho|[Vv]alida[çc]/, "sem estado de aprovação");
  const canvas = ler("../src/components/WorkflowCanvas.tsx");
  assert.match(canvas, /definirCriarProposto\(true\)/); // UX-30: o atalho abre o diálogo de criação
  assert.match(canvas, /deltasAtividades\(fluxo\.atual, fluxo\.proposto!, cliente\)/);
  assert.match(ler("../src/components/NoEtapa.tsx"), /data-testid="delta-atividade"/);
});
