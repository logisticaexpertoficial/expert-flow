import { test } from "node:test";
import assert from "node:assert/strict";
import { custoEtapa, custoHoraEfetivo, resumoCenario } from "../src/lib/custos.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { contarEtapasComCargo, contarEtapasComSistema, removerCargo, removerSistema } from "../src/lib/operacoes.ts";
import type { Cargo, EtapaData, EtapaNode, Sistema } from "../src/lib/tipos.ts";

const cargos: Cargo[] = [
  { id: "analista", nome: "[TESTE] Analista", custoHora: 80 },
  { id: "gerente", nome: "[TESTE] Gerente", custoHora: 150 },
];
const sistemas: Sistema[] = [
  { id: "erp", nome: "[TESTE] ERP", logo: null, custoMensal: 600, custoPorUso: null },
  { id: "crm", nome: "[TESTE] CRM", logo: null, custoMensal: 250, custoPorUso: null },
  { id: "bi", nome: "[TESTE] BI", logo: null, custoMensal: 900, custoPorUso: null },
  { id: "ocr", nome: "[TESTE] OCR", logo: null, custoMensal: 100, custoPorUso: 0.4 },
  { id: "sms", nome: "[TESTE] SMS", logo: null, custoMensal: 0, custoPorUso: 0.1 },
];
const ctx = { cargos, sistemas };
const semCadastro = { cargos: [], sistemas: [] };

function etapa(id: string, d: Partial<EtapaData>): EtapaNode {
  return {
    id,
    type: "etapa",
    position: { x: 0, y: 0 },
    data: { label: id, tempoMinutos: 0, frequenciaMensal: 0, cargoId: null, custoHoraManual: null, sistemaIds: [], modo: "manual", ...d },
  };
}

test("custo da atividade: (min/60) × frequência × custo/hora", () => {
  const c = custoEtapa(etapa("a", { tempoMinutos: 45, frequenciaMensal: 20, custoHoraManual: 85 }), semCadastro);
  assert.equal(c.porExecucao, 63.75);
  assert.equal(c.pessoasMensal, 1275);
  assert.equal(c.usoMensal, 0);
  assert.equal(c.mensal, 1275);
  assert.equal(c.anual, 15300);
  assert.equal(c.horasMes, 15);
});

test("herança: atividade com cargo herda o custo/hora do cargo", () => {
  const n = etapa("a", { tempoMinutos: 30, frequenciaMensal: 10, cargoId: "analista" });
  const ch = custoHoraEfetivo(n.data, cargos);
  assert.deepEqual([ch.valor, ch.origem, ch.cargo?.nome], [80, "cargo", "[TESTE] Analista"]);
  assert.equal(custoEtapa(n, ctx).mensal, 400);
  assert.equal(custoEtapa(n, ctx).cargoNome, "[TESTE] Analista");
});

test("herança: mudar o custo do cargo muda a atividade", () => {
  const n = etapa("a", { tempoMinutos: 60, frequenciaMensal: 1, cargoId: "analista" });
  const caro = cargos.map((c) => (c.id === "analista" ? { ...c, custoHora: 100 } : c));
  assert.equal(custoEtapa(n, { cargos: caro, sistemas }).mensal, 100);
});

test("herança: valor manual sobrescreve o cargo, inclusive R$ 0", () => {
  const n = etapa("a", { tempoMinutos: 60, frequenciaMensal: 1, cargoId: "gerente", custoHoraManual: 120 });
  assert.deepEqual([custoEtapa(n, ctx).custoHora, custoEtapa(n, ctx).origemCustoHora], [120, "manual"]);
  const zero = etapa("b", { tempoMinutos: 60, frequenciaMensal: 1, cargoId: "gerente", custoHoraManual: 0 });
  assert.equal(custoEtapa(zero, ctx).mensal, 0);
});

test("herança: cargo inexistente e sem manual → sem custo (R$ 0)", () => {
  const n = etapa("a", { tempoMinutos: 60, frequenciaMensal: 5, cargoId: "apagado" });
  const c = custoEtapa(n, ctx);
  assert.deepEqual([c.custoHora, c.origemCustoHora, c.mensal], [0, "sem-custo", 0]);
});

test("valores negativos ou inválidos contam como 0", () => {
  const n = etapa("a", { tempoMinutos: -30, frequenciaMensal: Number.NaN, custoHoraManual: 50 });
  assert.equal(custoEtapa(n, semCadastro).mensal, 0);
});

test("custo por uso: R$ por execução × frequência mensal, somado ao custo da atividade", () => {
  // 10 min × 300/mês × R$ 80/h = 4.000 ; uso: (0,40 + 0,10) × 300 = 150
  const n = etapa("a", { tempoMinutos: 10, frequenciaMensal: 300, cargoId: "analista", sistemaIds: ["ocr", "sms", "erp"] });
  const c = custoEtapa(n, ctx);
  assert.ok(Math.abs(c.pessoasMensal - 4000) < 1e-9);
  assert.ok(Math.abs(c.usoMensal - 150) < 1e-9);
  assert.ok(Math.abs(c.mensal - 4150) < 1e-9);
  assert.ok(Math.abs(c.porExecucao - (80 / 6 + 0.5)) < 1e-9);
  assert.deepEqual(c.sistemas.map((s) => s.id), ["erp", "ocr", "sms"]);
});

test("custo por uso: atividade automática sem tempo de pessoa custa só o uso", () => {
  const n = etapa("a", { tempoMinutos: 0, frequenciaMensal: 1000, modo: "automatica", sistemaIds: ["ocr"] });
  const c = custoEtapa(n, ctx);
  assert.equal(c.pessoasMensal, 0);
  assert.ok(Math.abs(c.mensal - 400) < 1e-9);
  // Sem tempo de pessoa, não é "sem custo" (nada a cobrar de pessoas).
  assert.equal(resumoCenario({ nodes: [n], edges: [] }, ctx).etapasSemCusto.length, 0);
});

test("resumo: totais, horas, ranking e sistemas mensais sem rateio", () => {
  const cen = {
    nodes: [
      etapa("barata", { tempoMinutos: 10, frequenciaMensal: 6, cargoId: "analista", sistemaIds: ["erp"] }), // 80
      etapa("cara", { tempoMinutos: 60, frequenciaMensal: 4, cargoId: "gerente", sistemaIds: ["erp", "crm"] }), // 600
      etapa("media", { tempoMinutos: 30, frequenciaMensal: 10, custoHoraManual: 50, sistemaIds: ["fantasma", "ocr"] }), // 250 + 4 de uso
    ],
    edges: [],
  };
  const r = resumoCenario(cen, ctx);
  assert.equal(r.pessoasMensal, 930);
  assert.equal(r.pessoasAnual, 11160);
  assert.ok(Math.abs(r.usoMensal - 4) < 1e-9);
  assert.equal(r.horasMes, 1 + 4 + 5);
  assert.deepEqual(r.ranking.map((e) => e.id), ["cara", "media", "barata"]);
  // ERP usado em 2 atividades conta uma vez; BI não usado não conta; id desconhecido é ignorado.
  assert.deepEqual(r.sistemas.map((f) => f.id), ["erp", "crm", "ocr"]);
  assert.equal(r.sistemasMensal, 950);
  assert.equal(r.sistemasAnual, 11400);
  assert.ok(Math.abs(r.totalMensal - (930 + 4 + 950)) < 1e-9);
  // O custo mensal do sistema não entra no custo da atividade.
  assert.equal(r.etapas[0].mensal, 80);
  assert.equal(r.etapasSemCusto.length, 0);
});

test("resumo do cenário vazio é zero", () => {
  const r = resumoCenario({ nodes: [], edges: [] }, ctx);
  assert.deepEqual([r.pessoasMensal, r.horasMes, r.sistemasMensal, r.totalMensal, r.ranking.length], [0, 0, 0, 0, 0]);
});

test("excluir cargo: atividades mantêm o custo (congelado como manual)", () => {
  const cliente = criarDadosExemplo().clientes[0];
  const fluxo = cliente.fluxos[0];
  const antes = resumoCenario(fluxo.atual, cliente).pessoasMensal;
  assert.ok(contarEtapasComCargo(cliente, "cargo-analista") > 0);
  const depois = removerCargo(cliente, "cargo-analista");
  assert.equal(depois.cargos.some((c) => c.id === "cargo-analista"), false);
  assert.equal(contarEtapasComCargo(depois, "cargo-analista"), 0);
  const f2 = depois.fluxos.find((f) => f.id === fluxo.id);
  assert.ok(f2);
  assert.equal(resumoCenario(f2.atual, depois).pessoasMensal, antes);
  assert.ok(f2.proposto);
  assert.equal(f2.proposto.nodes.find((n) => n.id === "lancar")?.data.custoHoraManual, 80);
});

test("excluir sistema: some do cadastro e das atividades", () => {
  const cliente = criarDadosExemplo().clientes[0];
  assert.ok(contarEtapasComSistema(cliente, "sis-erp") > 0);
  const depois = removerSistema(cliente, "sis-erp");
  assert.equal(contarEtapasComSistema(depois, "sis-erp"), 0);
  assert.equal(depois.sistemas.some((s) => s.id === "sis-erp"), false);
  assert.equal(depois.sistemas.length, cliente.sistemas.length - 1);
});
