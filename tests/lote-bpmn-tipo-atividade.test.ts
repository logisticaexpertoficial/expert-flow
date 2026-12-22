import assert from "node:assert/strict";
import { test } from "node:test";
import { custoEtapa, situacaoCusto } from "../src/lib/custos.ts";
import { resolverDadosIniciais } from "../src/lib/migracao.ts";
import { useBlueprint } from "../src/lib/store.ts";
import { VERSAO_DADOS } from "../src/lib/tipos.ts";
import { gerarBackup, lerBackup } from "../src/lib/backup.ts";
import { criarPacote, lerPacoteTexto } from "../src/lib/compartilhar.ts";
import { compararTiposAtividade, consolidarCenario, contarTiposAtividade, formatarContagemTipos } from "../src/lib/consolidado.ts";
import { criarElemento } from "../src/lib/elementos.ts";
import { criarModeloUsuario } from "../src/lib/modelosUsuario.ts";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { criarPacoteConsultor, lerPacoteConsultor } from "../src/lib/pacoteConsultor.ts";
import { INFO_TIPO_ATIVIDADE, tipoAtividadeEfetivo } from "../src/lib/tipoAtividade.ts";
import type { Cenario, DadosApp, EtapaData, EtapaNode, ModoExecucao, TipoAtividade, TipoNo } from "../src/lib/tipos.ts";

function no(id: string, data: Partial<EtapaData> = {}, tipo: TipoNo = "etapa"): EtapaNode {
  const base = criarElemento(tipo, { x: 0, y: 0 }, { nodes: [], edges: [] });
  return { ...base, id, data: { ...base.data, ...data } };
}

test("sugere um tipo pelo modo e pelos sistemas vinculados, sem gravar no dado", () => {
  const casos: [ModoExecucao, string[], TipoAtividade][] = [
    ["manual", [], "manual"],
    ["manual", ["erp"], "sistema"],
    ["sistema", [], "sistema"],
    ["hibrida", [], "sistema"],
    ["automatica", [], "automatica"],
    ["automatica", ["erp"], "automatica"],
  ];
  for (const [modo, sistemaIds, esperado] of casos) {
    const data = Object.freeze({ modo, sistemaIds });
    assert.deepEqual(tipoAtividadeEfetivo(data), { tipo: esperado, sugerido: true });
    assert.equal(Object.hasOwn(data, "tipoAtividade"), false);
  }
});

test("o tipo escolhido prevalece e confirmar o tipo sugerido passa a tratá-lo como explícito", () => {
  assert.deepEqual(tipoAtividadeEfetivo({ modo: "automatica", sistemaIds: ["erp"], tipoAtividade: "envio" }), {
    tipo: "envio", sugerido: false,
  });
  assert.deepEqual(tipoAtividadeEfetivo({ modo: "manual", sistemaIds: [], tipoAtividade: "manual" }), {
    tipo: "manual", sugerido: false,
  });
});

test("consolidado conta as atividades por tipo efetivo e calcula o delta Proposto menos Atual", () => {
  const legado = no("legado");
  delete legado.type;
  const elementos = (["raia", "inicio", "fim", "decisao", "subprocesso"] as const).map((tipo) =>
    no(`elemento-${tipo}`, { tipoAtividade: "envio" }, tipo),
  );
  const atual: Cenario = {
    nodes: [...elementos, legado, no("a"), no("b", { modo: "hibrida" }), no("c", { tipoAtividade: "envio" })],
    edges: [],
  };
  const proposto: Cenario = {
    nodes: [
      ...elementos,
      no("a", { tipoAtividade: "sistema" }),
      no("b", { modo: "automatica" }),
      no("c", { tipoAtividade: "recebimento" }),
      no("d", { tipoAtividade: "decisao" }),
      no("e", { tipoAtividade: "automatica" }),
    ],
    edges: [],
  };
  const contagemAtual = {
    manual: 2, sistemaOuAutomatica: 1, outros: 1, total: 4, sugeridos: 3,
    porTipo: { manual: 2, sistema: 1, automatica: 0, envio: 1, recebimento: 0, decisao: 0 },
  };
  assert.deepEqual(contarTiposAtividade(atual), contagemAtual);
  assert.deepEqual(compararTiposAtividade(atual, null), { atual: contagemAtual, proposto: null, delta: null });
  assert.deepEqual(compararTiposAtividade(atual, { nodes: [], edges: [] }).delta, {
    manual: -2, sistemaOuAutomatica: -1, outros: -1,
  });
  assert.deepEqual(compararTiposAtividade(atual, proposto), {
    atual: contagemAtual,
    proposto: {
      manual: 0, sistemaOuAutomatica: 3, outros: 2, total: 5, sugeridos: 1,
      porTipo: { manual: 0, sistema: 1, automatica: 2, envio: 0, recebimento: 1, decisao: 1 },
    },
    delta: { manual: -2, sistemaOuAutomatica: 2, outros: 1 },
  });
});

function clienteDeTeste() {
  const cliente = criarCliente("Tipo da atividade");
  const fluxo = criarFluxo("BPMN");
  fluxo.atual.nodes = [no("explícito", { tipoAtividade: "recebimento" }), no("ausente")];
  fluxo.proposto = { nodes: [no("explícito", { tipoAtividade: "decisao" }), no("ausente", { modo: "automatica" })], edges: [] };
  cliente.fluxos.push(fluxo);
  return { cliente, fluxo };
}

test("importação descarta tipos desconhecidos e mantém os demais dados da etapa", () => {
  const { cliente } = clienteDeTeste();
  const backup = gerarBackup([cliente], "tudo");
  const valoresInvalidos = ["hibrida", "desconhecido", "constructor", "__proto__", null, 1, ["manual"]];
  for (const tipoAtividade of valoresInvalidos) {
    const bruto = JSON.parse(JSON.stringify(backup));
    bruto.clientes[0].fluxos[0].atual.nodes[0].data.tipoAtividade = tipoAtividade;
    const lido = lerBackup(JSON.stringify(bruto));
    assert.ok(lido.ok);
    const data = lido.valor[0].fluxos[0].atual.nodes[0].data;
    assert.equal(Object.hasOwn(data, "tipoAtividade"), false);
    assert.equal(data.modo, "manual");
    assert.deepEqual(tipoAtividadeEfetivo(data), { tipo: "manual", sugerido: true });
  }
});

test("backup, compartilhamento e pacote do consultor preservam a presença e a ausência do tipo no round-trip JSON", () => {
  const { cliente, fluxo } = clienteDeTeste();
  const backup = gerarBackup([cliente], "tudo");
  const lido = lerBackup(JSON.stringify(backup));
  assert.ok(lido.ok);
  const reexportado = { ...gerarBackup(lido.valor, "tudo"), exportadoEm: backup.exportadoEm };
  assert.equal(JSON.stringify(reexportado), JSON.stringify(backup));
  assert.equal(Object.hasOwn(lido.valor[0].fluxos[0].atual.nodes[1].data, "tipoAtividade"), false);

  const pacote = criarPacote(cliente, fluxo.id, { semCustos: true });
  const compartilhado = lerPacoteTexto(JSON.stringify(pacote));
  assert.ok(compartilhado.ok);
  assert.equal(JSON.stringify(compartilhado.valor.pacote), JSON.stringify(pacote));

  const modelo = criarModeloUsuario(cliente, fluxo.id, "Atividades BPMN");
  const consultor = criarPacoteConsultor([modelo], null);
  const lidoConsultor = lerPacoteConsultor(JSON.stringify(consultor));
  assert.ok(lidoConsultor.ok);
  const { modelos, marca } = lidoConsultor.valor;
  const reexportadoConsultor = { ...criarPacoteConsultor(modelos, marca), geradoEm: consultor.geradoEm };
  assert.equal(JSON.stringify(reexportadoConsultor), JSON.stringify(consultor));
});

test("atividade nova com cargos cadastrados começa sem dados e não aumenta o total", () => {
  const cliente = criarCliente("Cliente");
  cliente.cargos.push({ id: "analista", nome: "Analista", custoHora: 60 });
  const preenchida = no("preenchida", { tempoMinutos: 60, frequenciaMensal: 2, cargoId: "analista" });
  const cenario = { nodes: [preenchida], edges: [] };
  const nova = criarElemento("etapa", { x: 250, y: 0 }, cenario);
  assert.equal(nova.data.tempoMinutos, 0);
  assert.equal(nova.data.frequenciaMensal, 0);
  assert.equal(situacaoCusto(custoEtapa(nova, cliente)).texto, "Sem dados de custo");
  const vazio = consolidarCenario({ nodes: [nova], edges: [] }, cliente);
  assert.equal(vazio.estadoDados, "sem-dados");
  const parcial = consolidarCenario({ ...cenario, nodes: [...cenario.nodes, nova] }, cliente);
  assert.equal(parcial.estadoDados, "parcial");
  assert.equal(parcial.incompletas, 1);
  assert.equal(parcial.totalMensal, 120);
});

test("Regra / verificação prevalece após edição do modo, gravação e reabertura", () => {
  const { cliente, fluxo } = clienteDeTeste();
  const dados: DadosApp = { versao: VERSAO_DADOS, clientes: [cliente] };
  useBlueprint.setState({ dados, clienteId: cliente.id, fluxoId: fluxo.id, cenario: "atual", salvamento: "outra-aba" });
  const atualizar = useBlueprint.getState().atualizarCenarioAberto;
  useBlueprint.getState().definirTipoAtividade(fluxo.atual.nodes[0].id, "decisao");
  atualizar((c) => ({ ...c, nodes: c.nodes.map((n) => ({ ...n, data: { ...n.data, modo: "automatica", sistemaIds: ["erp"] } })) }));
  const gravado = structuredClone(useBlueprint.getState().dados);
  const reaberto = resolverDadosIniciais(gravado, null, null, () => dados);
  const salvo = reaberto.dados.clientes[0].fluxos[0].atual.nodes[0].data;
  assert.equal(salvo.tipoAtividade, "decisao");
  assert.equal(salvo.modo, "automatica");
  assert.deepEqual(tipoAtividadeEfetivo(salvo), { tipo: "decisao", sugerido: false });
  assert.equal(INFO_TIPO_ATIVIDADE[salvo.tipoAtividade].rotulo, "Regra / verificação");
});

test("resumo nomeia os tipos efetivos e ignora os tipos sem ocorrências", () => {
  const cenario = { nodes: [no("a"), no("b"), no("c"), no("regra", { tipoAtividade: "decisao" }), no("losango", {}, "decisao")], edges: [] };
  assert.equal(formatarContagemTipos(contarTiposAtividade(cenario).porTipo), "3 Manual · 1 Regra / verificação");
});
