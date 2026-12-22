import assert from "node:assert/strict";
import { test } from "node:test";
import {
  adicionarTipo,
  erroNomeTipo,
  excluirTipo,
  mesclarTipos,
  novoRecurso,
  renomearTipo,
  rotuloTipoRecurso,
  TIPO_OUTRO,
  TIPOS_RECURSO_PADRAO,
  tiposDoCliente,
  usoDosTipos,
} from "../src/lib/recursos.ts";
import { validarCliente } from "../src/lib/validacao.ts";

// v0.5.9 — catálogo de tipos de recurso livre por cliente (id estável + nome editável).

test("sem personalização valem os sugeridos, com Outro por último", () => {
  const t = tiposDoCliente({});
  assert.deepEqual(t.map((x) => x.id), TIPOS_RECURSO_PADRAO.map((x) => x.id));
  assert.equal(t[t.length - 1].id, TIPO_OUTRO);
  // Outro sempre existe e fica por último, mesmo se o catálogo gravado o perdeu ou o pôs no meio.
  const sem = tiposDoCliente({ tiposRecurso: [{ id: TIPO_OUTRO, nome: "Diversos" }, { id: "x", nome: "AGV" }] });
  assert.deepEqual(sem.map((x) => x.id), ["x", TIPO_OUTRO]);
  assert.equal(tiposDoCliente({ tiposRecurso: [{ id: "x", nome: "AGV" }] }).at(-1)?.id, TIPO_OUTRO);
});

test("adicionar: entra antes de Outro; nome vazio ou repetido (sem acento/caixa) é recusado", () => {
  const base = tiposDoCliente({});
  const r = adicionarTipo(base, "tipo-1", "  Reach truck ");
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.deepEqual(r.tipos.at(-2), { id: "tipo-1", nome: "Reach truck" });
  assert.equal(r.tipos.at(-1)?.id, TIPO_OUTRO);
  assert.equal(adicionarTipo(r.tipos, "tipo-2", "   ").ok, false);
  const dup = adicionarTipo(r.tipos, "tipo-2", "reach  TRUCK");
  assert.equal(dup.ok, false);
  assert.match(erroNomeTipo(r.tipos, "DOCA") ?? "", /Já existe/);
});

test("renomear default por id: recursos passam a mostrar o nome novo", () => {
  const tipos = tiposDoCliente({});
  const r = renomearTipo(tipos, "doca", "Doca niveladora");
  assert.ok(r.ok);
  if (!r.ok) return;
  const rec = { ...novoRecurso("r1", 1), tipo: "doca" };
  assert.equal(rotuloTipoRecurso(rec, tipos), "Doca");
  assert.equal(rotuloTipoRecurso(rec, r.tipos), "Doca niveladora");
  // Renomear para o próprio nome (outra caixa) é permitido; para o nome de outro tipo, não.
  assert.ok(renomearTipo(r.tipos, "doca", "DOCA NIVELADORA").ok);
  assert.equal(renomearTipo(r.tipos, "doca", "Esteira / transportador").ok, false);
  // Outro também pode ser renomeado, e o rótulo sem descrição segue o nome novo.
  const o = renomearTipo(r.tipos, TIPO_OUTRO, "Diversos");
  assert.ok(o.ok);
  if (o.ok) assert.equal(rotuloTipoRecurso({ tipo: TIPO_OUTRO }, o.tipos), "Diversos");
});

test("excluir tipo em uso não perde informação: vira Outro com o nome antigo; Outro não se exclui", () => {
  const cliente = {
    tiposRecurso: [...tiposDoCliente({}), { id: "tipo-agv", nome: "AGV" }],
    recursos: [{ ...novoRecurso("r1", 1), tipo: "tipo-agv" }, { ...novoRecurso("r2", 2), tipo: "doca" }],
  };
  assert.equal(usoDosTipos(cliente.recursos).get("tipo-agv"), 1);
  const depois = excluirTipo(cliente, "tipo-agv");
  assert.equal(depois.tiposRecurso!.some((t) => t.id === "tipo-agv"), false);
  assert.equal(depois.recursos[0].tipo, TIPO_OUTRO);
  assert.equal(depois.recursos[0].tipoPersonalizado, "AGV");
  assert.equal(rotuloTipoRecurso(depois.recursos[0], tiposDoCliente(depois)), "AGV");
  assert.equal(depois.recursos[1].tipo, "doca");
  assert.equal(excluirTipo(cliente, TIPO_OUTRO), cliente);
});

test("id desconhecido não quebra: cai no rótulo sugerido ou em Outro", () => {
  const tipos = tiposDoCliente({ tiposRecurso: [{ id: "x", nome: "AGV" }] });
  assert.equal(rotuloTipoRecurso({ tipo: "doca" }, tipos), "Doca");
  assert.equal(rotuloTipoRecurso({ tipo: "tipo-sumiu" }, tipos), "Outro");
});

test("validação: tipo livre (qualquer id) passa; catálogo é preservado; dados v0.5.8 sem catálogo seguem iguais", () => {
  const v = validarCliente({
    id: "c", nome: "C", cargos: [], sistemas: [], fluxos: [],
    recursos: [{ id: "r1", nome: "A", tipo: "tipo-agv" }, { id: "r2", nome: "B", tipo: "doca" }],
    tiposRecurso: [{ id: "tipo-agv", nome: " AGV " }, { id: "doca", nome: "Doca niveladora" }, { id: "", nome: "x" }, { id: "tipo-agv", nome: "dup" }, 7],
  });
  assert.ok(v.ok);
  if (!v.ok) return;
  assert.equal(v.valor.recursos[0].tipo, "tipo-agv");
  assert.deepEqual(v.valor.tiposRecurso, [{ id: "tipo-agv", nome: "AGV" }, { id: "doca", nome: "Doca niveladora" }]);
  const antigo = validarCliente({ id: "c", nome: "C", cargos: [], sistemas: [], fluxos: [], recursos: [{ id: "r1", nome: "A", tipo: "outro", tipoPersonalizado: "Reach" }] });
  assert.ok(antigo.ok);
  if (!antigo.ok) return;
  assert.equal("tiposRecurso" in antigo.valor, false);
  assert.equal(rotuloTipoRecurso(antigo.valor.recursos[0], tiposDoCliente(antigo.valor)), "Reach");
});

test("mesclar catálogos: os do cliente valem; só entram tipos novos usados", () => {
  const base = tiposDoCliente({ tiposRecurso: [{ id: "doca", nome: "Doca X" }] });
  const extra = [{ id: "doca", nome: "Doca Y" }, { id: "tipo-a", nome: "AGV" }, { id: "tipo-b", nome: "Sorter" }];
  const m = mesclarTipos(base, extra, new Set(["tipo-a", "doca"]));
  assert.equal(m.find((t) => t.id === "doca")?.nome, "Doca X");
  assert.ok(m.some((t) => t.id === "tipo-a"));
  assert.equal(m.some((t) => t.id === "tipo-b"), false);
  assert.equal(m.at(-1)?.id, TIPO_OUTRO);
});
