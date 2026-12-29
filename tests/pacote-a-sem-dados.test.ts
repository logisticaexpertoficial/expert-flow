import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expandirPtBR } from "./fontePtBR.ts";
import { consolidarCenario, estadoDadosCusto } from "../src/lib/consolidado.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import type { Cenario, Cliente } from "../src/lib/tipos.ts";

// Pacote (a) — 2.1 "Sem dados de custo" + completude + aviso de decisões. Só derivação: totais inalterados.
const ler = (c: string) => expandirPtBR(readFileSync(new URL(c, import.meta.url), "utf8"));

test("estadoDadosCusto: completo / sem-dados / parcial", () => {
  assert.equal(estadoDadosCusto(5, 0, 100), "completo");
  assert.equal(estadoDadosCusto(0, 5, 0), "sem-dados");
  assert.equal(estadoDadosCusto(2, 3, 50), "parcial");
  // mensalidade de sistema sem atividade preenchida: tem valor, então é parcial (não "sem dados")
  assert.equal(estadoDadosCusto(0, 3, 90), "parcial");
});

test("exemplo: totais iguais ao resumoCenario e campos de completude coerentes", () => {
  const cliente = criarDadosExemplo().clientes[0];
  for (const fluxo of cliente.fluxos) {
    for (const cen of [fluxo.atual, fluxo.proposto].filter(Boolean) as Cenario[]) {
      const c = consolidarCenario(cen, cliente);
      const r = resumoCenario(cen, cliente);
      assert.equal(c.totalMensal, r.totalMensal);
      assert.equal(c.preenchidas, r.etapas.length - r.etapasIncompletas.length);
      assert.ok(c.preenchidas >= 0 && c.preenchidas <= c.atividades);
      assert.equal(c.decisoes, cen.nodes.filter((n) => n.type === "decisao").length);
    }
  }
});

test("cenário sem nenhum dado de custo → sem-dados, 0 de N", () => {
  const cliente = criarDadosExemplo().clientes[0];
  const base = cliente.fluxos[0].atual;
  const vazio: Cenario = {
    ...base,
    nodes: base.nodes.map((n) => ({ ...n, data: { ...n.data, tempoMinutos: 0, frequenciaMensal: 0, cargoId: null, custoHoraManual: null, sistemaIds: [], recursoIds: [] } })),
  };
  const semCad: Cliente = { ...cliente, sistemas: [], recursos: [] } as Cliente;
  const c = consolidarCenario(vazio, semCad);
  assert.equal(c.totalMensal, 0);
  assert.equal(c.preenchidas, 0);
  assert.equal(c.estadoDados, "sem-dados");
});

test("UI: sem dados não exibe R$ 0, mostra completude, atalho e aviso de decisões", () => {
  const src = ler("../src/components/ConsolidadoFluxo.tsx");
  assert.match(src, /Sem dados de custo/);
  assert.match(src, /atividades preenchidas/);
  assert.match(src, /parcial · \{completude\}/);
  assert.match(src, /Preencher em lote/);
  assert.match(src, /inclusive ramos alternativos/);
  const canvas = ler("../src/components/WorkflowCanvas.tsx");
  assert.match(canvas, /onPreencherEmLote=\{\(\) => selecionar\(\{ visao: "tabela" \}\)\}/);
});
