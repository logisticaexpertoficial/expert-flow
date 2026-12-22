import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { custoEtapa, resumoCenario } from "../src/lib/custos.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import {
  clientesParaVersaoAtual,
  migrarClientesV02paraV03,
  migrarV01,
  NOME_FLUXO_MIGRADO,
  resolverDadosIniciais,
} from "../src/lib/migracao.ts";

// Registro "main" como a v0.1 gravava (inclui campos internos do React Flow).
const registroV01 = {
  nodes: [
    {
      id: "1",
      type: "default",
      position: { x: 100, y: -40 },
      width: 150,
      height: 40,
      selected: true,
      positionAbsolute: { x: 100, y: -40 },
      data: { label: "[TESTE] Onboarding Cliente", tempoMinutos: 45, frequenciaMensal: 20, custoHora: 85 },
    },
    {
      id: "1730000000000",
      position: { x: 300, y: 180 },
      data: { label: "Etapa 2", tempoMinutos: 30, frequenciaMensal: 10, custoHora: 60, observacao: "campo extra" },
    },
  ],
  edges: [{ id: "reactflow__edge-1-1730000000000", source: "1", target: "1730000000000", animated: false }],
};

/** Backup exportado pela v0.2 (arquivo real do formato antigo). */
function backupV02() {
  return JSON.parse(readFileSync(new URL("./fixtures/backup-v02.json", import.meta.url), "utf8"));
}

const perto = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≈ ${b}`);

// ---------- v0.2 → v0.3 ----------

test("migração v0.2 → v0.3: ferramentas viram sistemas, sem perder nada", () => {
  const b = backupV02();
  const r = clientesParaVersaoAtual(2, b.clientes);
  assert.ok(r.ok, r.ok ? "" : r.erros.join("\n"));
  const [c] = r.valor;
  assert.equal("ferramentas" in c, false);
  assert.deepEqual(
    c.sistemas,
    b.clientes[0].ferramentas.map((f: { nome: string }) => ({ ...f, nome: f.nome.slice(8), exemplo: true, logo: null, custoPorUso: null })),
  );
  assert.deepEqual(c.cargos, b.clientes[0].cargos.map((cargo: { nome: string }) => ({ ...cargo, nome: cargo.nome.slice(8), exemplo: true })));
  assert.equal(c.fluxos[0].premissas, "Premissa da v0.2");
  assert.deepEqual(c.fluxos[0].atual.edges, b.clientes[0].fluxos[0].atual.edges);
  const [receber, lancar] = c.fluxos[0].atual.nodes;
  assert.equal(receber.width, 208);
  assert.equal((receber.data as Record<string, unknown>).observacao, "campo extra");
  assert.equal("ferramentaIds" in receber.data, false);
  assert.deepEqual(lancar.data.sistemaIds, ["ferr-erp"]);
  assert.equal(lancar.data.custoHoraManual, 95);
});

test("migração v0.2 → v0.3: modo Manual, ou Híbrida se a etapa já tinha ferramenta", () => {
  const r = clientesParaVersaoAtual(2, backupV02().clientes);
  assert.ok(r.ok);
  const f = r.valor[0].fluxos[0];
  assert.deepEqual(
    f.atual.nodes.map((n) => [n.id, n.data.modo]),
    [["receber", "manual"], ["lancar", "hibrida"], ["aprovar", "hibrida"]],
  );
  assert.deepEqual(f.proposto?.nodes.map((n) => n.data.modo), ["manual", "hibrida"]);
  assert.ok(f.atual.nodes.every((n) => n.type === "etapa"));
});

test("migração v0.2 → v0.3: os custos ficam idênticos aos da v0.2", () => {
  const r = clientesParaVersaoAtual(2, backupV02().clientes);
  assert.ok(r.ok);
  const c = r.valor[0];
  const res = resumoCenario(c.fluxos[0].atual, c);
  // 10/60×80×400 = 5.333,33 ; 8/60×95×400 = 5.066,67 ; 60/60×150×4 = 600
  perto(res.pessoasMensal, 11000);
  perto(res.sistemasMensal, 600);
  assert.equal(res.usoMensal, 0);
});

test("migração v0.2 → v0.3: não altera o objeto original", () => {
  const b = backupV02();
  const copia = structuredClone(b);
  migrarClientesV02paraV03(b.clientes);
  assert.deepEqual(b, copia);
});

test("dados de versão desconhecida são recusados", () => {
  assert.equal(clientesParaVersaoAtual(99, []).ok, false);
  assert.equal(clientesParaVersaoAtual(undefined, []).ok, false);
});

// ---------- v0.1 → v0.3 (cadeia) ----------

test("migração v0.1 → v0.3: preserva etapas, ligações, posições e campos extras", () => {
  const dados = migrarV01(structuredClone(registroV01));
  assert.ok(dados);
  assert.equal(dados.versao, 3);
  assert.equal(dados.clientes.length, 1);
  assert.deepEqual(dados.clientes[0].sistemas, []);
  const [fluxo] = dados.clientes[0].fluxos;
  assert.equal(fluxo.nome, NOME_FLUXO_MIGRADO);
  assert.equal(fluxo.proposto, null);
  assert.equal(fluxo.atual.nodes.length, 2);
  assert.deepEqual(fluxo.atual.edges, registroV01.edges);

  const [a, b] = fluxo.atual.nodes;
  assert.equal(a.id, "1");
  assert.equal(a.type, "etapa");
  assert.deepEqual(a.position, { x: 100, y: -40 });
  assert.equal(a.width, 150);
  assert.equal(a.data.label, "Onboarding Cliente");
  assert.equal(a.data.exemplo, true);
  assert.equal(a.data.cargoId, null);
  assert.equal(a.data.custoHoraManual, 85);
  assert.deepEqual(a.data.sistemaIds, []);
  assert.equal(a.data.modo, "manual");
  assert.equal((b.data as Record<string, unknown>).observacao, "campo extra");
});

test("migração v0.1 → v0.3: o custo de cada etapa continua idêntico ao da v0.1", () => {
  const dados = migrarV01(structuredClone(registroV01));
  assert.ok(dados);
  const [a, b] = dados.clientes[0].fluxos[0].atual.nodes;
  // v0.1: (45/60) × 85 × 20 = 1275 ; (30/60) × 60 × 10 = 300
  const vazio = { cargos: [], sistemas: [] };
  assert.equal(custoEtapa(a, vazio).mensal, 1275);
  assert.equal(custoEtapa(b, vazio).mensal, 300);
});

test("migração v0.1: fluxo vazio também é migrado (não volta o exemplo)", () => {
  const dados = migrarV01({ nodes: [], edges: [] });
  assert.ok(dados);
  assert.equal(dados.clientes[0].fluxos[0].atual.nodes.length, 0);
});

test("migração v0.1: valores inválidos viram 0 em vez de quebrar", () => {
  const dados = migrarV01({ nodes: [{ id: 7, data: { tempoMinutos: "abc", custoHora: -5 } }] });
  assert.ok(dados);
  const n = dados.clientes[0].fluxos[0].atual.nodes[0];
  assert.equal(n.id, "7");
  assert.equal(n.data.tempoMinutos, 0);
  assert.equal(n.data.custoHoraManual, 0);
  assert.deepEqual(n.position, { x: 0, y: 0 });
});

test("migração: entradas que não são v0.1 retornam null", () => {
  assert.equal(migrarV01(null), null);
  assert.equal(migrarV01(undefined), null);
  assert.equal(migrarV01({ edges: [] }), null);
  assert.equal(migrarV01({ clientes: [], nodes: [] }), null);
});

// ---------- dados iniciais ----------

test("dados iniciais: prioridade v0.3 > v0.2 > v0.1 > exemplo", () => {
  const v03 = criarDadosExemplo();
  const v02 = { versao: 2, clientes: backupV02().clientes };
  assert.equal(resolverDadosIniciais(v03, v02, registroV01, criarDadosExemplo).origem, "v03");
  const deV02 = resolverDadosIniciais(undefined, v02, registroV01, criarDadosExemplo);
  assert.equal(deV02.origem, "migrado-v02");
  assert.equal(deV02.dados.versao, 3);
  assert.equal(deV02.dados.clientes[0].sistemas.length, 2);
  assert.equal(resolverDadosIniciais(undefined, undefined, registroV01, criarDadosExemplo).origem, "migrado-v01");
  const ex = resolverDadosIniciais(undefined, undefined, undefined, criarDadosExemplo);
  assert.equal(ex.origem, "exemplo");
  assert.equal(ex.dados.clientes[0].exemplo, true);
});

test("dados iniciais: gravado corrompido lança erro (nunca sobrescreve com exemplo)", () => {
  assert.throws(() => resolverDadosIniciais({ versao: 3, clientes: "x" }, undefined, registroV01, criarDadosExemplo));
  assert.throws(() => resolverDadosIniciais(undefined, { versao: 2, clientes: "x" }, registroV01, criarDadosExemplo));
});

test("exemplo: nomes limpos e dados marcados", () => {
  const c = criarDadosExemplo().clientes[0];
  const nomes = [
    c.nome,
    ...c.cargos.map((x) => x.nome),
    ...c.sistemas.map((x) => x.nome),
    ...c.fluxos.flatMap((f) => [
      f.nome,
      ...f.atual.nodes.map((n) => n.data.label).filter(Boolean),
      ...(f.proposto?.nodes ?? []).map((n) => n.data.label).filter(Boolean),
    ]),
  ];
  for (const nome of nomes) assert.doesNotMatch(nome, /\[(TESTE|MODELO)\]/);
  for (const item of [c, ...c.fluxos, ...c.cargos, ...c.sistemas, ...c.recursos]) assert.equal(item.exemplo, true);
});
