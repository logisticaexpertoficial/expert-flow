import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { estadoDoProposto, ehEstadoProposto, rotuloEstadoProposto } from "../src/lib/estadoProposto.ts";
import { criarFluxo, criarProposto, removerProposto } from "../src/lib/operacoes.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { clientesParaVersaoAtual } from "../src/lib/migracao.ts";
import { gerarBackup, lerBackup } from "../src/lib/backup.ts";
import { custoEtapa, resumoCenario } from "../src/lib/custos.ts";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { useBlueprint } from "../src/lib/store.ts";
import { VERSAO_DADOS } from "../src/lib/tipos.ts";

const estados = ["rascunho", "em_validacao", "aprovado"] as const;

test("estado do Proposto: ausência, legado, rótulos e valores desconhecidos", () => {
  const fluxo = criarFluxo("Teste");
  assert.equal(estadoDoProposto({ ...fluxo, estadoProposto: "aprovado" }), null);
  assert.equal(estadoDoProposto({ ...fluxo, proposto: fluxo.atual }), "rascunho");
  assert.deepEqual(estados.map(rotuloEstadoProposto), ["Rascunho", "Em validação", "Aprovado"]);
  for (const estado of estados) {
    assert.ok(ehEstadoProposto(estado));
    assert.equal(estadoDoProposto({ ...criarProposto(fluxo), estadoProposto: estado }), estado);
  }
  for (const valor of [null, undefined, "", "publicado", 1, {}]) assert.equal(ehEstadoProposto(valor), false);
});

test("migração e backup: campo opcional, estados válidos preservados e inválidos descartados", () => {
  const dados = criarDadosExemplo();
  const fluxo = dados.clientes[0].fluxos[0];
  fluxo.proposto = structuredClone(fluxo.atual);
  delete fluxo.estadoProposto;
  const antigo = clientesParaVersaoAtual(VERSAO_DADOS, dados.clientes);
  assert.ok(antigo.ok);
  assert.equal(antigo.valor[0].fluxos[0].estadoProposto, undefined);
  assert.equal(estadoDoProposto(antigo.valor[0].fluxos[0]), "rascunho");
  const v02 = JSON.parse(readFileSync(new URL("./fixtures/backup-v02.json", import.meta.url), "utf8"));
  const migrado = clientesParaVersaoAtual(2, v02.clientes);
  assert.ok(migrado.ok);
  assert.equal(estadoDoProposto(migrado.valor[0].fluxos[0]), "rascunho");
  for (const valor of [...estados, "desconhecido", null, 23]) {
    const bruto = gerarBackup(dados.clientes, "tudo");
    const json = JSON.parse(JSON.stringify(bruto));
    json.clientes[0].fluxos[0].estadoProposto = valor;
    const lido = lerBackup(JSON.stringify(json));
    assert.ok(lido.ok);
    const f = lido.valor[0].fluxos[0];
    assert.equal(f.estadoProposto, ehEstadoProposto(valor) ? valor : undefined);
    if (!ehEstadoProposto(valor)) assert.equal("estadoProposto" in f, false);
  }
});

test("criar Proposto inicia em rascunho; estados não alteram custos nem deltas", () => {
  const cliente = criarDadosExemplo().clientes[0];
  const fluxo = criarProposto(cliente.fluxos[0]);
  assert.equal(fluxo.estadoProposto, "rascunho");
  assert.notEqual(fluxo.proposto, fluxo.atual);
  const atividade = fluxo.proposto!.nodes.find((n) => (n.type ?? "etapa") === "etapa")!;
  atividade.data.tempoMinutos = (atividade.data.tempoMinutos ?? 0) + 30;
  const resumo = resumoCenario(fluxo.proposto!, cliente);
  assert.ok(resumo.totalMensal > 0);
  const etapas = fluxo.proposto!.nodes.map((n) => custoEtapa(n, cliente));
  const comparativo = compararCenarios(fluxo.atual, fluxo.proposto!, cliente);
  for (const estado of estados) {
    const f = { ...fluxo, estadoProposto: estado };
    assert.deepEqual(resumoCenario(f.proposto!, cliente), resumo);
    assert.deepEqual(f.proposto!.nodes.map((n) => custoEtapa(n, cliente)), etapas);
    assert.deepEqual(compararCenarios(f.atual, f.proposto!, cliente), comparativo);
  }
  const removido = removerProposto(fluxo);
  assert.equal(removido.proposto, null);
  assert.equal("estadoProposto" in removido, false);
});

test("store: estado do Proposto é desfeito e refeito pelo histórico existente", async () => {
  const dados = criarDadosExemplo();
  const cliente = dados.clientes[0];
  cliente.fluxos[0] = criarProposto(cliente.fluxos[0]);
  const id = cliente.fluxos[0].id;
  useBlueprint.setState({ dados, carregamento: "ok", salvamento: "outra-aba", clienteId: cliente.id, fluxoId: id, cenario: "proposto" });
  const store = useBlueprint.getState();
  store.limparHistorico();
  const atual = () => useBlueprint.getState().dados!.clientes[0].fluxos[0];
  store.definirEstadoProposto(id, "em_validacao");
  assert.equal(atual().estadoProposto, "em_validacao");
  await new Promise((r) => setTimeout(r, 0));
  store.definirEstadoProposto(id, "aprovado");
  assert.equal(atual().estadoProposto, "aprovado");
  assert.ok(store.desfazer());
  assert.equal(atual().estadoProposto, "em_validacao");
  assert.ok(store.desfazer());
  assert.equal(atual().estadoProposto, "rascunho");
  assert.ok(store.refazer());
  assert.equal(atual().estadoProposto, "em_validacao");
  await new Promise((r) => setTimeout(r, 0));
  store.atualizarFluxo(cliente.id, id, removerProposto);
  await new Promise((r) => setTimeout(r, 0));
  store.definirEstadoProposto(id, "aprovado");
  assert.equal(atual().estadoProposto, undefined);
  assert.ok(store.desfazer());
  assert.equal(atual().estadoProposto, "em_validacao");
});
