import assert from "node:assert/strict";
import { test } from "node:test";
import {
  alternarVinculo,
  composicaoAtividade,
  envolvidosValidos,
  nivelComplexidade,
  resumoComposicao,
  tooltipComposicao,
} from "../src/lib/composicao.ts";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { criarPacote } from "../src/lib/compartilhar.ts";
import { custoEtapa } from "../src/lib/custos.ts";
import { contarEtapasComCargo, removerCargo } from "../src/lib/operacoes.ts";
import { novoRecurso } from "../src/lib/recursos.ts";
import type { Cliente, EtapaData, EtapaNode } from "../src/lib/tipos.ts";
import { validarCliente } from "../src/lib/validacao.ts";

// v0.5.10 — Composição da caixa: Gente (responsável + envolvidos), Recursos e Sistemas da atividade.

const empilhadeira = { ...novoRecurso("r1", 1), nome: "[TESTE] Empilhadeira", quantidade: 2, horasPrevistas: 100, modoCusto: "hora" as const, custoHora: 60 };
const doca = { ...novoRecurso("r2", 2), nome: "[TESTE] Doca" };
const cliente: Cliente = {
  id: "c",
  nome: "[TESTE] Cliente",
  cargos: [
    { id: "op", nome: "[TESTE] Operador", custoHora: 40 },
    { id: "conf", nome: "[TESTE] Conferente", custoHora: 35 },
    { id: "sup", nome: "[TESTE] Supervisor", custoHora: 80 },
  ],
  sistemas: [
    { id: "wms", nome: "[TESTE] WMS", logo: null, custoMensal: 1000, custoPorUso: null },
    { id: "erp", nome: "[TESTE] ERP", logo: null, custoMensal: 500, custoPorUso: 1 },
  ],
  recursos: [empilhadeira, doca],
  fluxos: [],
  criadoEm: "2026-10-27",
  atualizadoEm: "2026-10-27",
};

const base: EtapaData = { label: "[TESTE] Separar", tempoMinutos: 30, frequenciaMensal: 100, cargoId: "op", custoHoraManual: null, sistemaIds: [], modo: "manual" };
const no = (id: string, d: Partial<EtapaData> = {}): EtapaNode => ({ id, type: "etapa", position: { x: 0, y: 0 }, data: { ...base, ...d } });

test("consolida os três eixos: responsável + envolvidos, recursos e sistemas", () => {
  const c = composicaoAtividade({ ...base, envolvidosIds: ["conf", "sup"], recursoIds: ["r1"], sistemaIds: ["wms", "erp"] }, cliente);
  assert.deepEqual(c.gente.map((g) => [g.cargo.id, g.papel]), [["op", "responsavel"], ["conf", "envolvido"], ["sup", "envolvido"]]);
  assert.deepEqual(c.recursos.map((r) => r.recurso.id), ["r1"]);
  assert.deepEqual(c.sistemas.map((s) => s.id), ["wms", "erp"]);
  assert.deepEqual(c.contagem, { gente: 3, recursos: 1, sistemas: 2, total: 6 });
  assert.equal(c.nivel, "alta");
  assert.equal(c.custoHora, 40);
  assert.equal(c.recursosMensal, 2 * 100 * 60);
  assert.equal(c.sistemasMensal, 1500);
  assert.equal(resumoComposicao(c), "3 cargos · 1 equipamento · 2 sistemas");
});

test("ignora órfãos e duplicados; responsável não se repete como envolvido", () => {
  const d = { ...base, envolvidosIds: ["op", "conf", "conf", "sumiu"], recursoIds: ["r1", "r1", "x"], sistemaIds: ["wms", "wms", "y"] };
  const c = composicaoAtividade(d, cliente);
  assert.deepEqual(envolvidosValidos(d, cliente.cargos).map((x) => x.id), ["conf"]);
  assert.deepEqual(c.contagem, { gente: 2, recursos: 1, sistemas: 1, total: 4 });
  assert.equal(c.nivel, "moderada");
});

test("caixa vazia e níveis de complexidade", () => {
  const c = composicaoAtividade({ ...base, cargoId: null }, cliente);
  assert.equal(c.contagem.total, 0);
  assert.equal(c.nivel, "vazia");
  assert.equal(resumoComposicao(c), "0 cargos · 0 equipamentos · 0 sistemas");
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9].map(nivelComplexidade), ["vazia", "simples", "simples", "moderada", "moderada", "alta", "alta"]);
  // Recurso incompleto não soma no estimado (sem NaN).
  const inc = composicaoAtividade({ ...base, recursoIds: ["r2"] }, cliente);
  assert.equal(inc.recursosMensal, 0);
});

test("envolvidos são só informativos: custo da atividade não muda", () => {
  const sem = custoEtapa(no("a"), cliente);
  const com = custoEtapa(no("a", { envolvidosIds: ["conf", "sup"] }), cliente);
  assert.equal(com.mensal, sem.mensal);
  assert.equal(com.custoHora, 40);
});

test("tooltip repete o trio, mantém o formato de recursos e omite eixos vazios", () => {
  const t = tooltipComposicao("[TESTE] Separar", composicaoAtividade({ ...base, envolvidosIds: ["conf"], recursoIds: ["r1"], sistemaIds: ["wms"] }, cliente));
  const linhas = t.split("\n");
  assert.equal(linhas[0], "[TESTE] Separar");
  assert.equal(linhas[1], "2 cargos · 1 equipamento · 1 sistema");
  assert.match(t, /Gente: \[TESTE\] Operador \(responsável\), \[TESTE\] Conferente/);
  assert.match(t, /Equipamentos: \[TESTE\] Empilhadeira \(2\) ≈ R\$\s12\.000,00\/mês/);
  assert.match(t, /Sistemas: \[TESTE\] WMS/);
  const vazio = tooltipComposicao("X", composicaoAtividade({ ...base, cargoId: null }, cliente));
  assert.doesNotMatch(vazio, /Gente:|Equipamentos:|Sistemas:/);
});

test("alternarVinculo liga/desliga sem duplicar e aceita lista ausente", () => {
  assert.deepEqual(alternarVinculo(undefined, "a", true), ["a"]);
  assert.deepEqual(alternarVinculo(["a", "a", "b"], "a", true), ["b", "a"]);
  assert.deepEqual(alternarVinculo(["a", "b"], "a", false), ["b"]);
});

test("validação: envolvidosIds opcional e aditivo; não-texto é erro", () => {
  const mk = (data: Record<string, unknown>) => ({
    ...cliente,
    fluxos: [{ id: "f", nome: "F", premissas: "", criadoEm: "x", atualizadoEm: "x", atual: { nodes: [{ id: "a", type: "etapa", position: { x: 0, y: 0 }, data: { ...base, ...data } }], edges: [] }, proposto: null }],
  });
  const antigo = validarCliente(mk({}));
  assert.ok(antigo.ok);
  assert.equal(antigo.valor.fluxos[0].atual.nodes[0].data.envolvidosIds, undefined);
  const novo = validarCliente(mk({ envolvidosIds: ["conf"] }));
  assert.ok(novo.ok);
  assert.deepEqual(novo.valor.fluxos[0].atual.nodes[0].data.envolvidosIds, ["conf"]);
  assert.equal(validarCliente(mk({ envolvidosIds: [1] })).ok, false);
});

test("excluir cargo tira-o dos envolvidos sem mudar custo; contagem inclui envolvidos", () => {
  const c: Cliente = { ...cliente, fluxos: [{ id: "f", nome: "F", premissas: "", criadoEm: "x", atualizadoEm: "x", atual: { nodes: [no("a", { envolvidosIds: ["conf", "sup"] }), no("b", { cargoId: "conf" })], edges: [] }, proposto: null }] };
  assert.equal(contarEtapasComCargo(c, "conf"), 2);
  const r = removerCargo(c, "conf");
  const [a, b] = r.fluxos[0].atual.nodes;
  assert.deepEqual(a.data.envolvidosIds, ["sup"]);
  assert.equal(a.data.cargoId, "op");
  assert.equal(b.data.cargoId, null);
  assert.equal(b.data.custoHoraManual, 35);
});

test("compartilhar leva os cargos envolvidos; comparativo aponta mudança de envolvidos", () => {
  const c: Cliente = { ...cliente, fluxos: [{ id: "f", nome: "F", premissas: "", criadoEm: "x", atualizadoEm: "x", atual: { nodes: [no("a", { envolvidosIds: ["sup"] })], edges: [] }, proposto: { nodes: [no("a", { envolvidosIds: ["conf"] })], edges: [] } }] };
  const p = criarPacote(c, "f");
  assert.deepEqual(p.cliente.cargos.map((x) => x.id).sort(), ["conf", "op", "sup"]);
  const comp = compararCenarios(c.fluxos[0].atual, c.fluxos[0].proposto!, c);
  assert.match(JSON.stringify(comp), /envolvidos \[TESTE\] Supervisor → \[TESTE\] Conferente/);
});
