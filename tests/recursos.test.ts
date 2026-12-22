import assert from "node:assert/strict";
import { test } from "node:test";
import { criarCliente, criarFluxo, removerRecurso } from "../src/lib/operacoes.ts";
import { novoRecurso, recursosDosFluxos, resumoRecursos, usoDosRecursos } from "../src/lib/recursos.ts";
import { validarCliente } from "../src/lib/validacao.ts";
import { criarClienteModeloArmazemReferencia, RECURSOS } from "../src/lib/modeloArmazemReferencia.ts";
import { criarPacote } from "../src/lib/compartilhar.ts";
import { contagemCadastro, CADASTROS } from "../src/lib/store.ts";
import type { EtapaNode } from "../src/lib/tipos.ts";

function no(id: string, recursoIds: string[] | undefined, type = "etapa"): EtapaNode {
  return {
    id, type, position: { x: 0, y: 0 },
    data: { label: id, cargoId: null, custoHoraManual: null, tempoMinutos: 10, frequenciaMensal: 1, sistemaIds: [], modo: "manual", ...(recursoIds ? { recursoIds } : {}) },
  };
}

test("dados antigos (sem recursos nem recursoIds) carregam sem perda e ganham recursos: []", () => {
  const antigo = {
    id: "c", nome: "[TESTE] Antigo", criadoEm: "2026-01-01", atualizadoEm: "2026-01-01",
    cargos: [{ id: "op", nome: "[TESTE] Operador", custoHora: 50 }],
    sistemas: [],
    fluxos: [{ id: "f", nome: "[TESTE] F", atual: { nodes: [{ id: "a", type: "etapa", position: { x: 0, y: 0 }, data: { label: "A", cargoId: "op", custoHoraManual: null, tempoMinutos: 5, frequenciaMensal: 10, sistemaIds: [], modo: "manual" } }], edges: [] }, proposto: null }],
  };
  const r = validarCliente(antigo);
  assert.ok(r.ok, JSON.stringify(!r.ok && r.erros));
  assert.deepEqual(r.valor.recursos, []);
  assert.deepEqual(r.valor.cargos, antigo.cargos);
  assert.equal(r.valor.fluxos[0].atual.nodes[0].data.recursoIds, undefined);
});

test("validação normaliza recurso e mantém pessoas do cargo", () => {
  const r = validarCliente({
    id: "c", nome: "C", cargos: [{ id: "op", nome: "Op", custoHora: 40, pessoas: 6 }], sistemas: [], fluxos: [],
    recursos: [{ id: "r1", nome: "[TESTE] Paleteira" }, { id: "r2", nome: "[TESTE] Doca", tipo: "doca", quantidade: 3, custoMensal: 100, notas: "x" }],
  });
  assert.ok(r.ok);
  assert.equal(r.valor.cargos[0].pessoas, 6);
  // Recurso da v0.5.5 (sem modoCusto): migra sem perda. Com custo mensal ⇒ modo mensal, 176 h de
  // referência e 176 h previstas, preservando quantidade × R$/mês.
  assert.deepEqual(r.valor.recursos[0], { id: "r1", nome: "[TESTE] Paleteira", tipo: "outro", quantidade: 1, horasPrevistas: null, modoCusto: "mensal", custoHora: null, custoMensal: null, horasReferencia: 176, notas: "" });
  assert.deepEqual(r.valor.recursos[1], { id: "r2", nome: "[TESTE] Doca", tipo: "doca", quantidade: 3, horasPrevistas: 176, modoCusto: "mensal", custoHora: null, custoMensal: 100, horasReferencia: 176, notas: "x" });
  const dup = validarCliente({ id: "c", nome: "C", cargos: [], sistemas: [], fluxos: [], recursos: [{ id: "r", nome: "a" }, { id: "r", nome: "b" }] });
  assert.equal(dup.ok, false);
});

test("uso, resumo e remoção de recursos", () => {
  const c = criarCliente("[TESTE] Cliente");
  c.recursos = [
    { ...novoRecurso("emp", 1), nome: "[TESTE] Empilhadeira", tipo: "empilhadeira", quantidade: 2, custoMensal: 5000, horasPrevistas: 176 },
    { ...novoRecurso("doca", 2), nome: "[TESTE] Doca", tipo: "doca", quantidade: 3 },
  ];
  const f = criarFluxo("[TESTE] F");
  f.atual.nodes = [no("a", ["emp"]), no("b", ["emp", "doca"]), no("inicio", ["emp"], "inicio")];
  f.proposto = { nodes: [no("a", ["emp"])], edges: [] };
  c.fluxos = [f];
  const usos = usoDosRecursos(c);
  assert.deepEqual(usos.get("emp"), { atual: 2, proposto: 1, total: 3, fluxos: 1 });
  assert.deepEqual(usos.get("doca"), { atual: 1, proposto: 0, total: 1, fluxos: 1 });
  assert.deepEqual(resumoRecursos(c.recursos), { unidades: 5, horasTotais: 352, custoMensal: 10000, custoAnual: 120000, incompletos: 1 });
  assert.deepEqual(recursosDosFluxos(c, [f]).map((r) => r.id), ["emp", "doca"]);
  assert.equal(contagemCadastro(c, "recursos"), 2);
  assert.deepEqual(CADASTROS.map((x) => x.id), ["gente", "recursos", "sistemas"]);

  const sem = removerRecurso(c, "emp");
  assert.deepEqual(sem.recursos.map((r) => r.id), ["doca"]);
  assert.deepEqual(sem.fluxos[0].atual.nodes.map((n) => n.data.recursoIds), [[], ["doca"], []]);
  assert.deepEqual(sem.fluxos[0].proposto!.nodes[0].data.recursoIds, []);
  assert.deepEqual(c.recursos.length, 2, "não muta o original");
});

test("modelo de referência de armazém traz recursos de exemplo vinculados a atividades e o pacote leva só os usados", () => {
  const c = criarClienteModeloArmazemReferencia();
  assert.equal(c.recursos.length, RECURSOS.length);
  assert.ok(c.recursos.every((r) => r.exemplo === true));
  assert.ok(!c.recursos.some((r) => r.tipo === "coletor"), "coletor fica em Sistemas: sem contar duas vezes");
  const usos = usoDosRecursos(c);
  assert.ok(c.recursos.every((r) => usos.get(r.id)!.total > 0));
  const r = validarCliente(structuredClone(c));
  assert.ok(r.ok);
  const fluxo = c.fluxos[0];
  const pacote = criarPacote(c, fluxo.id);
  const nos = pacote.cliente.fluxos.flatMap((f) => [...f.atual.nodes, ...(f.proposto?.nodes ?? [])]);
  const usados = new Set(nos.flatMap((n) => n.data.recursoIds ?? []));
  assert.ok(usados.size > 0);
  assert.deepEqual(new Set(pacote.cliente.recursos.map((x) => x.id)), usados);
});
