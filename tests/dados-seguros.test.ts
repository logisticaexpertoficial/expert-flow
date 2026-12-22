import { useBlueprint } from "../src/lib/store.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gerarBackup, lerBackup } from "../src/lib/backup.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { validarClientes } from "../src/lib/validacao.ts";
import { dadosDeResgate, escolherDados, guardarPendente } from "../src/lib/storage.ts";

test("importação hostil descarta campos desconhecidos e sugestões incompletas", () => {
  const { clientes } = criarDadosExemplo();
  const { nodes, edges } = clientes[0].fluxos[0].atual;
  const extra = JSON.parse('{"intruso":1,"__proto__":{"x":1},"constructor":{},"prototype":[] }');
  const adulterar = (obj: object) => Object.defineProperties(obj, Object.getOwnPropertyDescriptors(extra));
  adulterar(nodes[0]);
  adulterar(nodes[0].data);
  adulterar(edges[0]);
  edges[0].data = { ...extra, rotulo: "Sim" };
  nodes[0].parentNode = "inexistente";
  nodes[1].parentNode = nodes[0].id;
  Object.assign(nodes[0].data, { sugestaoAplicada: { id: "s", titulo: "Teste" } });
  const r = lerBackup(JSON.stringify(gerarBackup(clientes, "tudo")));
  assert.ok(r.ok);
  const c = r.valor[0].fluxos[0].atual;
  assert.equal(c.nodes[0].data.sugestaoAplicada, undefined);
  assert.equal(c.nodes[0].parentNode, undefined);
  assert.equal(c.nodes[1].parentNode, undefined);
  assert.equal(c.edges[0].data?.rotulo, "Sim");
  for (const obj of [c.nodes[0], c.nodes[0].data, c.edges[0], c.edges[0].data!]) {
    for (const k of Object.keys(extra)) assert.equal(Object.hasOwn(obj, k), false);
  }
});

test("fases não formam ciclos e continuam aceitando filhos", () => {
  const { clientes } = criarDadosExemplo();
  const [a,b,c] = clientes[0].fluxos[0].atual.nodes;
  a.type = b.type = "raia";
  a.parentNode = b.id;
  b.parentNode = c.parentNode = a.id;
  const r = validarClientes(clientes);
  assert.ok(r.ok);
  assert.deepEqual(r.valor[0].fluxos[0].atual.nodes.slice(0,3).map(n => n.parentNode), [undefined, undefined, a.id]);
});

test("rejeita JSON malformado e coordenadas não finitas", () => {
  assert.equal(lerBackup("{").ok, false);
  const { clientes } = criarDadosExemplo();
  for (const valor of [Infinity, -Infinity, NaN]) {
    for (const eixo of ["x","y"] as const) {
      clientes[0].fluxos[0].atual.nodes[0].position = { x: 0, y: 0, [eixo]: valor };
      const r = validarClientes(clientes);
      assert.ok(!r.ok);
      assert.match(r.erros.join(), /position.*finitos/);
    }
  }
});

test("só recupera cópia válida mais nova ou sem banco legível", () => {
  const banco = { ...criarDadosExemplo(), revisao: 4 };
  const copia = { ...banco, clientes: [], revisao: 5 };
  for (const revisao of [0,3,4]) assert.equal(escolherDados(banco, { ...copia, revisao }).recuperado, false);
  assert.equal(escolherDados(banco, { revisao: 9 }).recuperado, false);
  assert.equal(escolherDados(banco, { ...copia, base: 2, aba: "antiga" }).recuperado, false);
  for (const registro of [banco, undefined, { clientes: "inválido", revisao: 8 }]) {
    const r = escolherDados(registro, copia);
    assert.equal(r.recuperado, true);
    assert.deepEqual(r.dados.clientes, []);
  }
});

test("resgate preserva dados brutos, inclusive quando o banco falha", async () => {
  const banco = { clientes: "inválido" };
  const emergencia = { revisao: 2 };
  const falha = async () => { throw new Error("indisponível"); };
  assert.deepEqual(await dadosDeResgate(async () => banco, () => emergencia), { banco, emergencia });
  assert.equal((await dadosDeResgate(falha, () => emergencia)).emergencia, emergencia);
  await assert.rejects(dadosDeResgate(falha, () => undefined), /resgate/);
});

test("cota esgotada sinaliza falha da cópia sem lançar exceção", () => {
  assert.equal(guardarPendente(criarDadosExemplo(), {
    setItem() { throw new DOMException("Sem espaço", "QuotaExceededError"); },
    removeItem() {}, getItem: () => null,
  }), false);
});

test("backups v0.1, v0.2 e v0.3 preservam os dados normalizados na ida e volta", () => {
  const antigos = [
    JSON.stringify({ nodes: [{ id: "a", position: {x:1,y:2}, data: { label: "Teste", custoHora: 37 } }] }),
    readFileSync(new URL("./fixtures/backup-v02.json", import.meta.url), "utf8"),
    JSON.stringify(gerarBackup(criarDadosExemplo().clientes, "tudo")),
  ];
  for (const texto of antigos) {
    const r = lerBackup(texto);
    assert.ok(r.ok);
    assert.deepEqual(lerBackup(JSON.stringify(gerarBackup(r.valor, "tudo"))), r);
  }
});

test("seleção e medição ficam em memória sem alterar datas ou agendar salvamento", () => {
  const anterior = useBlueprint.getState();
  const dados = criarDadosExemplo();
  const cliente = dados.clientes[0];
  const fluxo = cliente.fluxos[0];
  cliente.atualizadoEm = fluxo.atualizadoEm = "2020-01-01T00:00:00Z";
  try {
    useBlueprint.setState({ dados, clienteId: cliente.id, fluxoId: fluxo.id, carregamento: "ok" });
    useBlueprint.getState().atualizarCenarioAberto(c => ({
      ...c, nodes: c.nodes.map(n => ({ ...n, selected: true, width: 180 })),
    }), { historico: false });
    const estado = useBlueprint.getState();
    const atual = estado.dados!.clientes[0];
    assert.equal(atual.atualizadoEm, cliente.atualizadoEm);
    assert.equal(atual.fluxos[0].atualizadoEm, fluxo.atualizadoEm);
    assert.equal(atual.fluxos[0].atual.nodes[0].selected, true);
    assert.equal(estado.salvamento, "salvo");
    assert.equal(estado.houveAlteracoes, false);
    assert.equal(estado.podeDesfazer, false);
  } finally {
    useBlueprint.setState(anterior, true);
  }
});
