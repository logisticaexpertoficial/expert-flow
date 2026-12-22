import assert from "node:assert/strict";
import test from "node:test";
import { clientesParaVersaoAtual, migrarExemplos, resolverDadosIniciais } from "../src/lib/migracao.ts";
import { criarClienteDeModelo, criarClienteEssenciais, criarCopiaModelo, encontrarClienteDeModelo } from "../src/lib/modelos.ts";
import { VERSAO_DADOS } from "../src/lib/tipos.ts";

test("migra prefixos de exemplo sem alterar dados, vínculos ou texto do consultor", () => {
  const cliente = criarClienteEssenciais();
  const [fluxo] = cliente.fluxos;
  const [no] = fluxo.atual.nodes;
  const antigo = {
    ...cliente,
    nome: "[MODELO]Armazém renomeado",
    origemModelo: undefined,
    exemplo: undefined,
    extensao: { manter: true },
    cargos: cliente.cargos.map((c) => ({ ...c, nome: "[TESTE] " + c.nome, exemplo: undefined })),
    sistemas: cliente.sistemas.map((s) => ({ ...s, nome: "[MODELO]" + s.nome, exemplo: undefined })),
    recursos: cliente.recursos.map((r) => ({ ...r, nome: "[MODELO] " + r.nome, exemplo: undefined })),
    fluxos: [{
      ...fluxo,
      nome: "[MODELO] [TESTE]" + fluxo.nome,
      exemplo: undefined,
      premissas: "Tempos são [MODELO]. Manter [piloto] na análise.",
      atual: { ...fluxo.atual, nodes: [{ ...no, data: { ...no.data, label: "[TESTE]" + no.data.label, observacao: "preservar" } }, ...fluxo.atual.nodes.slice(1)] },
    }, ...cliente.fluxos.slice(1)],
  };
  const entrada = [antigo];
  const original = structuredClone(entrada);
  const migrado = migrarExemplos(entrada);
  assert.deepEqual(entrada, original);
  assert.deepEqual(migrarExemplos(migrado), migrado);
  assert.deepEqual(migrado, [{
    ...cliente, nome: "Armazém renomeado", extensao: { manter: true },
    fluxos: [{
      ...fluxo,
      premissas: "Tempos são valores de exemplo. Manter [piloto] na análise.",
      atual: { ...fluxo.atual, nodes: [{ ...no, data: { ...no.data, exemplo: true, observacao: "preservar" } }, ...fluxo.atual.nodes.slice(1)] },
    }, ...cliente.fluxos.slice(1)],
  }]);

  const validado = clientesParaVersaoAtual(VERSAO_DADOS, entrada);
  assert.ok(validado.ok);
  assert.equal(validado.valor[0].origemModelo, "essenciais");
  assert.equal(validado.valor[0].fluxos[0].atual.nodes[0].data.exemplo, true);
  assert.deepEqual(clientesParaVersaoAtual(VERSAO_DADOS, validado.valor), validado);
});

test("cria uma cópia por origem, mesmo com outro nome ou após migração", () => {
  const modelo = criarClienteEssenciais();
  const outroModelo = criarClienteDeModelo("armazenagem");
  const lista = criarCopiaModelo([outroModelo], modelo, "Projeto da equipe");
  assert.equal(lista.length, 2);
  assert.equal(lista[0], outroModelo);
  assert.equal(lista[1].nome, "Projeto da equipe");
  assert.doesNotMatch(JSON.stringify(lista[1]), /"exemplo":true/);
  assert.equal(modelo.exemplo, true);
  assert.equal(lista[1].fluxos.length, 5);
  assert.equal(encontrarClienteDeModelo(lista, "essenciais"), lista[1]);
  assert.equal(criarCopiaModelo(lista, criarClienteEssenciais(), "Outro nome"), lista);

  const legado = clientesParaVersaoAtual(VERSAO_DADOS, [{ ...modelo, origemModelo: undefined, exemplo: undefined, nome: "Cópia antiga renomeada" }]);
  assert.ok(legado.ok);
  assert.equal(criarCopiaModelo(legado.valor, modelo, modelo.nome), legado.valor);
});

test("a carga limpa selos de cópias salvas e preserva dados e demonstrações sem origem", () => {
  const antigo = criarClienteEssenciais();
  antigo.fluxos[0].atual.nodes[0].data.exemplo = true;
  antigo.fluxos[0].premissas = "Premissa editada pelo consultor.";
  const demonstracao = { ...criarClienteDeModelo("armazenagem"), id: "demonstracao", origemModelo: undefined };
  const gravado = { versao: VERSAO_DADOS, clientes: [antigo, demonstracao] };
  const exemplo = () => { throw new Error("Há dados gravados"); };
  const carregar = (entrada: unknown) => resolverDadosIniciais(entrada, undefined, undefined, exemplo).dados;
  const dados = carregar(gravado);
  const [copia, original] = dados.clientes;

  const validado = clientesParaVersaoAtual(VERSAO_DADOS, gravado.clientes);
  assert.ok(validado.ok);
  const esperado = JSON.parse(JSON.stringify(validado.valor[0], (chave, valor) => chave === "exemplo" ? undefined : valor));
  assert.deepEqual(copia, esperado);
  assert.deepEqual(original, validado.valor[1]);
  assert.equal(original.exemplo, true);
  assert.equal(antigo.fluxos[0].atual.nodes[0].data.exemplo, true);
  assert.deepEqual(carregar(dados), dados);
  assert.equal(criarCopiaModelo(dados.clientes, criarClienteEssenciais(), "Duplicada"), dados.clientes);
});


test("nova cópia confirmada usa um cliente distinto e preserva as duas cópias na carga", () => {
  const primeiro = criarClienteEssenciais();
  const segundo = criarClienteEssenciais();
  const clientes = criarCopiaModelo([], primeiro, "Projeto");
  const comNova = criarCopiaModelo(clientes, segundo, "Projeto (2)", true);
  assert.deepEqual(comNova.map((cliente) => cliente.nome), ["Projeto", "Projeto (2)"]);
  assert.notEqual(comNova[0].id, comNova[1].id);
  assert.doesNotMatch(JSON.stringify(comNova), /"exemplo":true/);
  assert.equal(encontrarClienteDeModelo(comNova, "essenciais"), comNova[0]);
  assert.equal(criarCopiaModelo(comNova, segundo, "Reenvio", true), comNova);
  const recarga = clientesParaVersaoAtual(VERSAO_DADOS, comNova);
  assert.ok(recarga.ok);
  assert.deepEqual(recarga.valor, comNova);
});
