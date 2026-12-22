import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aplicarPatchAtividades, loteDemaisDaFase } from "../src/lib/tabela.ts";
import { lerBackup } from "../src/lib/backup.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { useBlueprint } from "../src/lib/store.ts";
import { VERSAO_DADOS, type Cenario, type EtapaNode } from "../src/lib/tipos.ts";

function fixture() {
  const r = lerBackup(readFileSync(new URL("./fixtures/backup-v02.json", import.meta.url), "utf8"));
  assert.ok(r.ok);
  return r.valor[0];
}

function cenarioFases(): Cenario {
  const base = fixture().fluxos[0].atual.nodes[0];
  const no = (id: string, x: number, type = "etapa"): EtapaNode => ({
    ...structuredClone(base), id, type, position: { x, y: 100 },
    data: { ...base.data, cargoId: null, tempoMinutos: 0, frequenciaMensal: 0 },
  });
  return { nodes: [
    { ...no("fase", 0, "raia"), position: { x: 0, y: 0 }, width: 900, height: 400 },
    { ...no("fase2", 1200, "raia"), position: { x: 1200, y: 0 }, width: 900, height: 400 },
    no("a", 50), no("b", 350), no("fora", 1300),
    no("decisao", 50, "decisao"), no("inicio", 50, "inicio"), no("fim", 50, "fim"), no("sub", 50, "subprocesso"),
  ], edges: [] };
}

test("lote: aplica somente campos fornecidos nas atividades listadas e preserva os demais elementos", () => {
  const antes = cenarioFases();
  const copia = structuredClone(antes);
  const depois = aplicarPatchAtividades(antes, ["a", "b", "decisao", "inicio", "fim", "sub", "fase"], { cargoId: "cargo-analista", tempoMinutos: 12 });
  for (const n of depois.nodes) {
    const original = antes.nodes.find((x) => x.id === n.id)!;
    assert.deepEqual(n, ["a", "b"].includes(n.id) ? { ...original, data: { ...original.data, cargoId: "cargo-analista", tempoMinutos: 12 } } : original);
  }
  assert.deepEqual(antes, copia, "helper não muta entrada");
  const vazio = aplicarPatchAtividades(depois, ["a"], { cargoId: "", tempoMinutos: "", frequenciaMensal: null });
  assert.equal(vazio, depois);
  assert.equal(aplicarPatchAtividades(depois, ["a"], { tempoMinutos: undefined, frequenciaMensal: NaN }), depois);
  const semCargo = aplicarPatchAtividades(depois, ["a"], { cargoId: null, tempoMinutos: 0 });
  assert.equal(semCargo.nodes.find((n) => n.id === "a")!.data.cargoId, null);
  assert.equal(semCargo.nodes.find((n) => n.id === "a")!.data.tempoMinutos, 0);
});

test("fase: copia só valores definidos e alcança somente as demais atividades da mesma fase", () => {
  const cenario = cenarioFases();
  const origem = cenario.nodes.find((n) => n.id === "a")!;
  origem.data = { ...origem.data, cargoId: "cargo-analista", tempoMinutos: 15, frequenciaMensal: undefined as unknown as number, custoHoraManual: 99 };
  const lote = loteDemaisDaFase(cenario, "a");
  assert.deepEqual(lote.ids, ["b"]);
  assert.deepEqual(lote.patch, { cargoId: "cargo-analista", tempoMinutos: 15 });
  const depois = aplicarPatchAtividades(cenario, lote.ids, lote.patch);
  assert.equal(depois.nodes.find((n) => n.id === "b")!.data.frequenciaMensal, 0);
  assert.equal(depois.nodes.find((n) => n.id === "b")!.data.custoHoraManual, null);
  assert.equal(depois.nodes.find((n) => n.id === "fora"), cenario.nodes.find((n) => n.id === "fora"));
  origem.data.cargoId = null;
  origem.data.tempoMinutos = 0;
  assert.deepEqual(loteDemaisDaFase(cenario, "a").patch, {}, "zeros/vazios não são copiados");
  assert.deepEqual(loteDemaisDaFase(cenario, "decisao"), { ids: [], patch: {} });
  assert.deepEqual(loteDemaisDaFase({ ...cenario, nodes: cenario.nodes.filter((n) => n.type !== "raia") }, "a"), { ids: [], patch: {} });
});

test("Faturamento: totais permanecem iguais sem edição", () => {
  const cliente = fixture();
  const fluxo = cliente.fluxos[0];
  assert.equal(fluxo.nome, "Faturamento");
  const antes = resumoCenario(fluxo.atual, cliente);
  assert.ok(Math.abs(antes.pessoasMensal - 11000) < 0.001);
  assert.equal(antes.sistemasMensal, 600);
  assert.ok(Math.abs(antes.totalMensal - 11600) < 0.001);
  const semEdicao = aplicarPatchAtividades(fluxo.atual, fluxo.atual.nodes.map((n) => n.id), { tempoMinutos: "", cargoId: "" });
  assert.deepEqual(resumoCenario(semEdicao, cliente), antes);
});

const tarefa = () => new Promise((r) => setTimeout(r, 0));
test("store: cada lote tem um passo de desfazer, inclusive no Proposto e na cópia de fase", async () => {
  const cliente = fixture();
  const fluxo = cliente.fluxos[0];
  fluxo.atual = cenarioFases();
  fluxo.proposto = structuredClone(fluxo.atual);
  useBlueprint.setState({ dados: { versao: VERSAO_DADOS, clientes: [cliente] }, carregamento: "ok", salvamento: "outra-aba", clienteId: cliente.id, fluxoId: fluxo.id, cenario: "proposto" });
  useBlueprint.getState().limparHistorico();
  await tarefa();
  const aberto = () => useBlueprint.getState().dados!.clientes[0].fluxos[0];
  const antes = structuredClone(aberto());
  useBlueprint.getState().atualizarAtividadesEmLote(["a", "b"], { tempoMinutos: 30, frequenciaMensal: 200 });
  assert.deepEqual(aberto().atual, antes.atual);
  for (const id of ["a", "b"]) assert.equal(aberto().proposto!.nodes.find((n) => n.id === id)!.data.tempoMinutos, 30);
  await tarefa();
  assert.equal(useBlueprint.getState().desfazer(), true);
  assert.deepEqual(aberto().proposto, antes.proposto);
  assert.equal(useBlueprint.getState().desfazer(), false);
  assert.equal(useBlueprint.getState().refazer(), true);
  await tarefa();
  useBlueprint.getState().limparHistorico();
  useBlueprint.getState().atualizarAtividadesEmLote(["a"], { tempoMinutos: 45 });
  await tarefa();
  const antesFase = structuredClone(aberto().proposto!);
  const lote = loteDemaisDaFase(antesFase, "a");
  useBlueprint.getState().atualizarAtividadesEmLote(lote.ids, lote.patch);
  assert.equal(aberto().proposto!.nodes.find((n) => n.id === "b")!.data.tempoMinutos, 45);
  await tarefa();
  assert.equal(useBlueprint.getState().desfazer(), true);
  assert.deepEqual(aberto().proposto, antesFase);
  assert.equal(useBlueprint.getState().desfazer(), true, "edição anterior continua sendo outro passo");
  assert.equal(useBlueprint.getState().desfazer(), false);
});
