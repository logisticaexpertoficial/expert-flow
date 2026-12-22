import assert from "node:assert/strict";
import test from "node:test";
import { checarFluxo } from "../src/lib/checarFluxo.ts";
import { duplicarSelecao } from "../src/lib/copiarColar.ts";
import { adicionarLigacao, cliqueParaConectar, validarReconexao } from "../src/lib/conectar.ts";
import { criarElemento, HANDLE_ENTRADA_TOPO, HANDLE_SAIDA_BAIXO, tamanhoNo } from "../src/lib/elementos.ts";
import { criarFluxoComEsqueleto } from "../src/lib/fluxoInicial.ts";
import { criarCliente } from "../src/lib/operacoes.ts";
import { adicionarAtividadeNaSequencia, adicionarElementoNaSequencia } from "../src/lib/proximaAtividade.ts";
import { clienteDeModeloUsuario, criarModeloUsuario } from "../src/lib/modelosUsuario.ts";
import type { Cenario } from "../src/lib/tipos.ts";

const cliente = criarCliente("Projeto");
const esqueleto = () => criarFluxoComEsqueleto("Fluxo").atual;
const pares = (c: Cenario) => c.edges.map((e) => `${e.source}>${e.target}`).sort();

test("a paleta encaixa quatro atividades em série mesmo sem card selecionado", () => {
  const base = esqueleto();
  const [inicio, provisoria, fim] = base.nodes;
  let c = { ...base, nodes: [inicio, fim], edges: base.edges.filter((e) => e.source !== provisoria.id && e.target !== provisoria.id) };
  const ids = [inicio.id];
  for (let i = 0; i < 4; i++) {
    const r = adicionarAtividadeNaSequencia(c, null);
    c = r.cenario;
    ids.push(r.novoId);
  }
  ids.push(fim.id);
  assert.deepEqual(pares(c), ids.slice(1).map((id, i) => `${ids[i]}>${id}`).sort());
  const nos = ids.map((id) => c.nodes.find((n) => n.id === id)!);
  for (let i = 1; i < nos.length; i++) {
    assert.ok(nos[i].position.x >= nos[i - 1].position.x + tamanhoNo(nos[i - 1]).largura);
  }
});

test("a seleção intercala a atividade mesmo com o sucessor à esquerda", () => {
  const c = esqueleto();
  const [inicio, primeira, fim] = c.nodes;
  const r = adicionarAtividadeNaSequencia(c, primeira.id);
  const segunda = r.cenario.nodes.find((n) => n.id === r.novoId)!;
  const invertido = {
    ...r.cenario,
    nodes: r.cenario.nodes.map((n) => n.id === segunda.id ? { ...n, position: { x: primeira.position.x - 500, y: 400 } } : n),
  };
  const antes = structuredClone(invertido);
  const novo = adicionarAtividadeNaSequencia(invertido, primeira.id);
  assert.deepEqual(invertido, antes);
  assert.deepEqual(pares(novo.cenario), [
    `${inicio.id}>${primeira.id}`, `${primeira.id}>${novo.novoId}`, `${novo.novoId}>${segunda.id}`, `${segunda.id}>${fim.id}`,
  ].sort());
});

test("criação e reconexão rejeitam Fim como origem, entrada no Início, duplicata e auto ligação", () => {
  const c = esqueleto();
  const [inicio, atividade, fim] = c.nodes;
  const fase = criarElemento("raia", { x: 0, y: 400 }, c);
  c.nodes.push(fase);
  const [entrada] = c.edges;
  for (const conexao of [
    { source: fim.id, target: atividade.id },
    { source: atividade.id, target: inicio.id },
    { source: atividade.id, target: atividade.id },
    { source: atividade.id, target: "ausente" },
    { source: atividade.id, target: fase.id },
    { source: inicio.id, target: fim.id, targetHandle: "inexistente" },
    { source: atividade.id, target: fim.id, sourceHandle: HANDLE_SAIDA_BAIXO, targetHandle: HANDLE_ENTRADA_TOPO },
  ]) {
    assert.equal(adicionarLigacao(c, conexao), c);
    assert.equal(validarReconexao(c, entrada.id, conexao), null);
  }
  assert.deepEqual(cliqueParaConectar(c, null, fim.id), { origemId: null, conexao: null });
  const valida = { source: inicio.id, target: fim.id };
  assert.equal(adicionarLigacao(c, valida).edges.length, c.edges.length + 1);
  assert.ok(validarReconexao(c, entrada.id, valida));
});

test("cópia de Meus modelos perde os selos herdados de demonstração", () => {
  const exemplo = { ...cliente, exemplo: true as const, origemModelo: "demonstracao" };
  const fluxo = { ...criarFluxoComEsqueleto("Demonstração"), exemplo: true as const };
  exemplo.fluxos = [fluxo];
  const modelo = criarModeloUsuario(exemplo, fluxo.id, "Meu processo");
  const copia = clienteDeModeloUsuario(modelo);
  assert.equal(copia.exemplo, undefined);
  assert.equal(copia.fluxos[0].exemplo, undefined);
  assert.equal(copia.origemModelo, `usuario:${modelo.id}`);
  assert.equal(modelo.cliente.exemplo, true);
  assert.notEqual(copia.id, exemplo.id);
});

test("uma decisão antes do Fim mantém o rótulo no ramo ao encaixar a nova atividade", () => {
  const c = esqueleto();
  const [, atividade, fim] = c.nodes;
  const decisao = criarElemento("decisao", { x: 650, y: 220 }, c);
  c.nodes.push(decisao);
  c.edges = c.edges.filter((e) => e.target !== fim.id);
  const comDecisao = adicionarLigacao(adicionarLigacao(adicionarLigacao(c, {
    source: atividade.id, target: decisao.id,
  }), { source: decisao.id, target: fim.id }), { source: decisao.id, target: atividade.id, sourceHandle: "baixo" });
  const r = adicionarAtividadeNaSequencia(comDecisao, null);
  const saemDaDecisao = r.cenario.edges.filter((e) => e.source === decisao.id);
  assert.deepEqual(saemDaDecisao.map((e) => [e.target, e.data?.rotulo]).sort(), [[r.novoId, "Sim"], [atividade.id, "Não"]].sort());
  assert.equal(r.cenario.edges.find((e) => e.source === r.novoId && e.target === fim.id)?.data?.rotulo, "");
});

test("Checar fluxo distingue a atividade encadeada de uma cópia sem ligações", () => {
  const { cenario, novoId } = adicionarAtividadeNaSequencia(esqueleto(), null);
  const soltas = (c: Cenario) => checarFluxo(c, cliente)
    .filter(({ texto }) => texto.includes("não está ligada a nada"))
    .map(({ elementoId }) => elementoId);
  assert.deepEqual(soltas(cenario), []);

  const copia = duplicarSelecao(cenario, cliente.id);
  assert.ok(copia);
  const copiada = copia.cenario.nodes.find((n) => n.selected);
  assert.ok(copiada);
  assert.notEqual(copiada.id, novoId);
  assert.deepEqual(pares(copia.cenario), pares(cenario));
  assert.deepEqual(soltas(copia.cenario), [copiada.id]);
});

test("a decisão entra depois da atividade selecionada ou antes do Fim, em espaço livre", () => {
  const c = esqueleto();
  const [inicio, atividade, fim] = c.nodes;
  for (const selecionadoId of [atividade.id, null]) {
    const { cenario, novoId } = adicionarElementoNaSequencia(c, "decisao", selecionadoId);
    const decisao = cenario.nodes.find((n) => n.id === novoId)!;
    const sucessor = cenario.nodes.find((n) => n.id === fim.id)!;
    assert.equal(decisao.type, "decisao");
    assert.equal(decisao.selected, true);
    assert.ok(decisao.position.x >= atividade.position.x + tamanhoNo(atividade).largura);
    assert.ok(sucessor.position.x >= decisao.position.x + tamanhoNo(decisao).largura);
    assert.deepEqual(pares(cenario), [`${inicio.id}>${atividade.id}`, `${atividade.id}>${novoId}`, `${novoId}>${fim.id}`].sort());
    assert.equal(cenario.edges.find((e) => e.source === novoId)?.data?.rotulo, "Sim");
  }
});

test("a decisão substitui uma saída rotulada mesmo com o sucessor à esquerda", () => {
  const c = esqueleto();
  const [, atividade, fim] = c.nodes;
  fim.position = { x: atividade.position.x - 350, y: atividade.position.y + 200 };
  const antiga = c.edges.find((e) => e.source === atividade.id)!;
  antiga.data = { rotulo: "Conferido", tipo: "normal" };
  const { cenario, novoId } = adicionarElementoNaSequencia(c, "decisao", atividade.id);
  assert.equal(cenario.edges.length, c.edges.length + 1);
  assert.ok(!cenario.edges.some((e) => e.id === antiga.id || (e.source === atividade.id && e.target === fim.id)));
  assert.equal(cenario.edges.find((e) => e.source === atividade.id && e.target === novoId)?.data?.rotulo, "Conferido");
  assert.equal(cenario.edges.find((e) => e.source === novoId && e.target === fim.id)?.data?.rotulo, "Sim");
});

test("uma nova saída repõe Sim quando resta Não e fica sem rótulo se os dois já existem", () => {
  const c = esqueleto();
  const [, atividade, fim] = c.nodes;
  const decisao = criarElemento("decisao", { x: 650, y: 220 }, c);
  const extra = criarElemento("etapa", { x: 900, y: 220 }, c);
  c.nodes.push(decisao, extra);
  const r = adicionarLigacao(adicionarLigacao(c, { source: decisao.id, target: fim.id }), { source: decisao.id, target: atividade.id });
  const semSim = { ...r, edges: r.edges.filter((e) => e.source !== decisao.id || e.data?.rotulo !== "Sim") };
  const reposto = adicionarLigacao(semSim, { source: decisao.id, target: fim.id });
  const terceiro = adicionarLigacao(reposto, { source: decisao.id, target: extra.id });
  assert.deepEqual(terceiro.edges.filter((e) => e.source === decisao.id).map((e) => e.data?.rotulo), ["Não", "Sim", ""]);
});
