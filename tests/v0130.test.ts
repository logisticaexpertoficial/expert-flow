import assert from "node:assert/strict";
import { test } from "node:test";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { aplicarEntrada, lerEntrada, NOME_CLIENTE_NOVO, semEntrada } from "../src/lib/entrada.ts";
import { criarClienteDeModelo, MODELOS } from "../src/lib/modelos.ts";
import { criarCliente } from "../src/lib/operacoes.ts";
import { temTrabalhoSalvo } from "../src/lib/trabalhoSalvo.ts";
import { versaoApp } from "../src/lib/versao.ts";

test("parâmetros de /app: modelos válidos, novo=1 e o resto segue o padrão", () => {
  for (const m of MODELOS) assert.deepEqual(lerEntrada(`?modelo=${m.id}`), { tipo: "modelo", id: m.id });
  assert.deepEqual(lerEntrada("?novo=1"), { tipo: "novo" });
  for (const busca of ["", "?modelo=nao-existe", "?modelo=", "?novo=0", "?code=abc&state=x"]) assert.equal(lerEntrada(busca), null, busca);
  assert.deepEqual(lerEntrada("?modelo=nao-existe&novo=1"), { tipo: "novo" });
});

test("limpar o endereço preserva o retorno do login e o hash", () => {
  assert.equal(semEntrada("https://flow.exemplo/app?modelo=pcp"), "/app");
  assert.equal(semEntrada("https://flow.exemplo/app?novo=1&code=c&state=s#h"), "/app?code=c&state=s#h");
});

test("modelo é acrescentado sem tocar nos clientes existentes e não duplica ao repetir", () => {
  const meu = criarCliente("Expedição — Armazém");
  const original = structuredClone(meu);
  const r = aplicarEntrada([meu], { tipo: "modelo", id: "expedicao" });
  assert.equal(r.clientes.length, 2);
  assert.deepEqual(r.clientes[0], original);
  assert.equal(r.clientes[1].nome, "Expedição — Armazém (2)");
  assert.equal(r.clientes[1].id, r.clienteId);
  assert.equal(r.fluxoId, r.clientes[1].fluxos[0].id);
  const de_novo = aplicarEntrada(r.clientes, { tipo: "modelo", id: "expedicao" });
  assert.equal(de_novo.clientes, r.clientes);
  assert.equal(de_novo.clienteId, r.clienteId);
});

test("todos os modelos abrem com um fluxo selecionado", () => {
  for (const m of MODELOS) {
    const r = aplicarEntrada([], { tipo: "modelo", id: m.id });
    assert.equal(r.clientes.length, 1, m.id);
    assert.ok(r.clientes[0].fluxos.some((f) => f.id === r.fluxoId), m.id);
  }
});

test("novo=1 cria um cliente em branco e reaproveita o que ainda está vazio", () => {
  const meu = criarClienteDeModelo("pcp");
  const r = aplicarEntrada([meu], { tipo: "novo" });
  assert.equal(r.clientes[0], meu);
  assert.equal(r.clientes[1].nome, NOME_CLIENTE_NOVO);
  assert.equal(r.fluxoId, null);
  assert.equal(aplicarEntrada(r.clientes, { tipo: "novo" }).clientes, r.clientes);
  const usado = [{ ...r.clientes[1], cargos: [{ id: "c", nome: "Conferente", custoHora: 1 }] }];
  assert.equal(aplicarEntrada(usado, { tipo: "novo" }).clientes[1].nome, "Novo cliente (2)");
});

test("há trabalho salvo: só com clientes (v0.2/v0.3) ou atividades (v0.1)", () => {
  assert.ok(temTrabalhoSalvo({ versao: 3, clientes: [{}] }));
  assert.ok(temTrabalhoSalvo({ nodes: [{}], edges: [] }));
  for (const vazio of [undefined, null, {}, { clientes: [] }, { nodes: [] }, "x"]) assert.ok(!temTrabalhoSalvo(vazio));
});

test("versão 0.15.0 e custos de referência da Expedição intactos", () => {
  assert.equal(versaoApp, "0.15.0");
  const cliente = criarClienteDeModelo("expedicao");
  const { atual, proposto } = cliente.fluxos[0];
  const c = compararCenarios(atual, proposto!, cliente);
  assert.equal(c.atual.totalMensal.toFixed(2), "33197.40");
  assert.equal(c.proposto.totalMensal.toFixed(2), "30507.42");
  assert.equal(c.resultadoLiquidoMensal.toFixed(2), "2689.98");
});

test("modelo com vários fluxos abre o último, também ao reaproveitar a cópia intocada", () => {
  const r = aplicarEntrada([], { tipo: "modelo", id: "armazem" });
  assert.ok(r.clientes[0].fluxos.length > 1);
  assert.equal(r.fluxoId, r.clientes[0].fluxos.at(-1)!.id);
  const de_novo = aplicarEntrada(r.clientes, { tipo: "modelo", id: "armazem" });
  assert.equal(de_novo.clientes, r.clientes);
  assert.equal(de_novo.fluxoId, r.fluxoId);
});

test("cliente renomeado ou editado não é reaberto como exemplo: entra uma cópia nova", () => {
  for (const m of MODELOS) {
    const entrada = { tipo: "modelo", id: m.id } as const;
    const base = aplicarEntrada([], entrada).clientes[0];
    const depois = new Date(Date.parse(base.criadoEm) + 1000).toISOString();
    const casos = [
      { ...base, nome: "Cliente real Ltda." },
      { ...base, nome: `${base.nome} - filial` },
      { ...base, atualizadoEm: depois },
    ];
    for (const real of casos) {
      const original = structuredClone(real);
      const r = aplicarEntrada([real], entrada);
      assert.equal(r.clientes.length, 2, m.id);
      assert.deepEqual(r.clientes[0], original);
      assert.notEqual(r.clienteId, real.id);
      assert.notEqual(r.clientes[1].nome, real.nome);
      // Repetir o link reaproveita a cópia nova, sem acumular.
      assert.equal(aplicarEntrada(r.clientes, entrada).clientes, r.clientes);
    }
  }
});
