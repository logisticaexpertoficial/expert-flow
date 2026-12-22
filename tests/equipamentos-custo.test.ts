import assert from "node:assert/strict";
import { test } from "node:test";
import { criarCliente, criarFluxo, criarProposto } from "../src/lib/operacoes.ts";
import {
  custoHoraRecurso,
  custoRecurso,
  duplicarRecurso,
  HORAS_REFERENCIA_PADRAO,
  inserirCopia,
  novoRecurso,
  possivelDuplicidadeSistema,
  resumoRecursos,
} from "../src/lib/recursos.ts";
import { pendenciasRelatorio, resumoCenario } from "../src/lib/custos.ts";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { resumoExecutivo } from "../src/lib/relatorio.ts";
import { graficoCapa } from "../src/lib/graficoCapa.ts";
import { composicaoCusto } from "../src/lib/painel-fluxo.ts";
import { validarCliente } from "../src/lib/validacao.ts";
import type { EtapaNode, Recurso } from "../src/lib/tipos.ts";

function rec(p: Partial<Recurso>): Recurso {
  return { ...novoRecurso(p.id ?? "r", 1), nome: "[TESTE] Equip", ...p };
}

function no(id: string, recursoIds: string[], type = "etapa", fluxoRefId?: string): EtapaNode {
  return {
    id, type, position: { x: 0, y: 0 },
    data: { label: id, cargoId: null, custoHoraManual: 60, tempoMinutos: 60, frequenciaMensal: 1, sistemaIds: [], modo: "manual", recursoIds, ...(fluxoRefId ? { fluxoRefId } : {}) },
  };
}

const perto = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test("equipamentos: custo estimado = quantidade × horas previstas × R$/h (direto)", () => {
  const c = custoRecurso(rec({ quantidade: 2, horasPrevistas: 150, modoCusto: "hora", custoHora: 40 }));
  assert.equal(c.mensal, 12000);
  assert.equal(c.anual, 144000);
  assert.equal(c.horasTotais, 300);
  assert.equal(c.custoHora.origem, "direto");
  assert.equal(c.estado, "completo");
  assert.equal(c.utilizacao, null, "modo direto não tem referência");
});

test("equipamentos: R$/h derivado = custo mensal ÷ horas de referência; previstas ≠ referência", () => {
  const r = rec({ quantidade: 3, horasPrevistas: 150, modoCusto: "mensal", custoMensal: 6500, horasReferencia: 176 });
  const ch = custoHoraRecurso(r);
  assert.equal(ch.origem, "derivado");
  perto(ch.valor!, 6500 / 176);
  const c = custoRecurso(r);
  perto(c.mensal, 3 * 150 * (6500 / 176));
  perto(c.utilizacao!, 150 / 176);
  // Mudar a referência muda o R$/h; mudar as previstas muda só o uso.
  perto(custoRecurso({ ...r, horasReferencia: 352 }).mensal, 3 * 150 * (6500 / 352));
  perto(custoRecurso({ ...r, horasPrevistas: 176 }).mensal, 3 * 6500);
});

test("equipamentos: referência ≤ 0 ou vazia nunca divide por zero; vazio vira 0 com pendência", () => {
  for (const horasReferencia of [0, -5, null, Number.NaN]) {
    const c = custoRecurso(rec({ quantidade: 2, horasPrevistas: 100, modoCusto: "mensal", custoMensal: 1000, horasReferencia }));
    assert.equal(c.mensal, 0, String(horasReferencia));
    assert.equal(c.custoHora.valor, null);
    assert.equal(c.custoHora.problema, "referencia-invalida");
    assert.deepEqual(c.faltando, ["referencia"]);
    assert.ok(Number.isFinite(c.anual));
  }
  const vazio = custoRecurso(novoRecurso("x", 1));
  assert.equal(vazio.mensal, 0);
  assert.equal(vazio.estado, "vazio");
  const semHoras = custoRecurso(rec({ modoCusto: "hora", custoHora: 30, horasPrevistas: null }));
  assert.equal(semHoras.mensal, 0);
  assert.equal(semHoras.texto, "Falta horas previstas");
  const zeroQtd = custoRecurso(rec({ quantidade: 0, modoCusto: "hora", custoHora: 30, horasPrevistas: 10 }));
  assert.equal(zeroQtd.mensal, 0);
  assert.deepEqual(zeroQtd.faltando, ["quantidade"]);
  // R$ 0/h informado (ativo próprio) é dado completo, não pendência.
  assert.equal(custoRecurso(rec({ modoCusto: "hora", custoHora: 0, horasPrevistas: 100 })).estado, "completo");
});

test("equipamentos: duplicar copia todos os campos de custo e dimensionamento, logo após o original", () => {
  const a = rec({ id: "a", nome: "[TESTE] Empilhadeira", quantidade: 3, horasPrevistas: 150, modoCusto: "mensal", custoHora: 12, custoMensal: 6500, horasReferencia: 200, notas: "n" });
  const b = rec({ id: "b" });
  const copia = duplicarRecurso(a, "a2");
  assert.equal(copia.nome, "Cópia de [TESTE] Empilhadeira");
  assert.deepEqual({ ...copia, id: a.id, nome: a.nome }, a);
  assert.equal(custoRecurso(copia).mensal, custoRecurso(a).mensal);
  assert.deepEqual(inserirCopia([a, b], "a", copia).map((r) => r.id), ["a", "a2", "b"]);
});

test("equipamentos: migração v0.5.5 → v0.5.6 preserva o valor antigo (qtd × R$/mês) e o novo schema valida", () => {
  const r = validarCliente({
    id: "c", nome: "C", cargos: [], sistemas: [], fluxos: [],
    recursos: [
      { id: "a", nome: "[TESTE] Antigo", tipo: "empilhadeira", quantidade: 2, custoMensal: 5000, notas: "" },
      { id: "b", nome: "[TESTE] Novo", tipo: "doca", quantidade: 1, horasPrevistas: 10, modoCusto: "hora", custoHora: 7, custoMensal: null, horasReferencia: 0, notas: "" },
    ],
  });
  assert.ok(r.ok);
  perto(custoRecurso(r.valor.recursos[0]).mensal, 10000);
  assert.equal(r.valor.recursos[0].horasReferencia, HORAS_REFERENCIA_PADRAO);
  assert.equal(r.valor.recursos[1].horasReferencia, 0, "não reescreve dado novo");
  assert.equal(custoRecurso(r.valor.recursos[1]).mensal, 70);
  const ruim = validarCliente({ id: "c", nome: "C", cargos: [], sistemas: [], fluxos: [], recursos: [{ id: "x", nome: "x", modoCusto: "anual" }] });
  assert.equal(ruim.ok, false);
});

test("equipamentos: entram 1× no total do fluxo (pai + subprocessos), sem rateio; não vinculados ficam fora", () => {
  const c = criarCliente("[TESTE] C");
  c.recursos = [
    rec({ id: "emp", quantidade: 1, horasPrevistas: 100, modoCusto: "hora", custoHora: 50 }),
    rec({ id: "solto", quantidade: 1, horasPrevistas: 100, modoCusto: "hora", custoHora: 999 }),
  ];
  const filho = criarFluxo("[TESTE] Filho");
  filho.atual.nodes = [no("f1", ["emp"]), no("f2", ["emp"])];
  const pai = criarFluxo("[TESTE] Pai");
  pai.atual.nodes = [no("p1", ["emp"]), no("sub", [], "subprocesso", filho.id)];
  c.fluxos = [pai, filho];
  const rf = resumoCenario(filho.atual, c);
  assert.equal(rf.equipamentosMensal, 5000, "2 atividades usam o mesmo recurso: conta 1×");
  const rp = resumoCenario(pai.atual, c);
  assert.equal(rp.equipamentosMensal, 5000, "pai + subprocesso: 1×");
  assert.deepEqual(rp.recursosConsolidados.map((r) => r.id), ["emp"]);
  perto(rp.totalMensal, rp.pessoasMensal + rp.usoMensal + rp.sistemasMensal + rp.equipamentosMensal);
  assert.equal(rp.subprocessosMensal, rp.totalMensal - (60 + 5000), "rollup do filho sem repetir o equipamento");
  // O custo de atividade (ranking) continua só pessoas + uso.
  assert.ok(rp.etapas.every((e) => e.mensal === 60));
  // Resumo do cadastro (operação) inclui o não vinculado.
  assert.equal(resumoRecursos(c.recursos).custoMensal, 5000 + 99900);
  // Composição fecha 100% com a parte de equipamentos.
  const partes = composicaoCusto(rp);
  perto(partes.reduce((s, p) => s + p.mensal, 0), rp.totalMensal);
});

test("equipamentos: comparativo, relatório, gráfico da capa e pendências", () => {
  const c = criarCliente("[TESTE] C");
  c.recursos = [
    rec({ id: "emp", quantidade: 2, horasPrevistas: 100, modoCusto: "hora", custoHora: 50 }),
    rec({ id: "nova", nome: "[TESTE] Esteira", quantidade: 1, horasPrevistas: null, modoCusto: "hora", custoHora: 10 }),
  ];
  let f = criarFluxo("[TESTE] F");
  f.atual.nodes = [no("a", ["emp"])];
  f = criarProposto(f);
  f.proposto!.nodes = [no("a", ["nova"])];
  c.fluxos = [f];
  const comp = compararCenarios(f.atual, f.proposto!, c);
  assert.equal(comp.economiaEquipamentosMensal, 10000);
  assert.deepEqual(comp.recursosRemovidos.map((r) => r.id), ["emp"]);
  assert.deepEqual(comp.recursosNovos.map((r) => r.id), ["nova"]);
  assert.ok(comp.etapas[0].mudancas.some((m) => m.startsWith("equipamentos ")));
  const ex = resumoExecutivo(f, c);
  const linha = ex.linhas.find((l) => l.rotulo === "Equipamentos (R$/mês)")!;
  assert.deepEqual([linha.atual, linha.proposto, linha.reducao], [10000, 0, 10000]);
  assert.ok(ex.pendencias.some((p) => p.nome === "Equipamento: [TESTE] Esteira" && p.texto === "Falta horas previstas"));
  const g = graficoCapa(comp.atual, comp.proposto);
  assert.deepEqual(g.barras.map((b) => b.chave), ["pessoas", "sistemas", "equipamentos", "total"]);
  assert.equal(g.incompleto, true);
  assert.equal(pendenciasRelatorio(comp.atual, null).length, 0);
  // Fluxo sem equipamento não ganha linha/barra vazia.
  const c2 = { ...c, recursos: [] };
  assert.ok(!resumoExecutivo(f, c2).linhas.some((l) => l.rotulo === "Equipamentos (R$/mês)"));
  assert.ok(!graficoCapa(resumoCenario(f.atual, c2), null).barras.some((b) => b.chave === "equipamentos"));
});

test("equipamentos: aviso de possível duplicidade com Sistemas (coletor RF nos dois cadastros)", () => {
  const sistemas = [
    { id: "s1", nome: "Coletor RF / app mobile", logo: null, custoMensal: 1900, custoPorUso: null },
    { id: "s2", nome: "WMS", logo: null, custoMensal: 4500, custoPorUso: null },
  ];
  assert.equal(possivelDuplicidadeSistema({ nome: "[TESTE] Coletor", tipo: "coletor" }, sistemas)?.id, "s1");
  assert.equal(possivelDuplicidadeSistema({ nome: "[MODELO] Coletor RF", tipo: "outro" }, sistemas)?.id, "s1");
  assert.equal(possivelDuplicidadeSistema({ nome: "[TESTE] Empilhadeira", tipo: "empilhadeira" }, sistemas), null);
  assert.equal(possivelDuplicidadeSistema({ nome: "WMS", tipo: "outro" }, sistemas), null, "nome curto demais não dispara");
});
