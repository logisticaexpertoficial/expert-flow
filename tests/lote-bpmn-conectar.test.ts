import { test } from "node:test";
import assert from "node:assert/strict";
import { adicionarLigacao, cliqueParaConectar, validarReconexao } from "../src/lib/conectar.ts";
import { layoutDesenho, rotaOrtogonal } from "../src/lib/desenho.ts";
import { criarElemento, novaLigacao, validarLigacao } from "../src/lib/elementos.ts";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { useBlueprint } from "../src/lib/store.ts";
import { VERSAO_DADOS, type Cenario, type TipoNo } from "../src/lib/tipos.ts";

function cenarioDeTeste(): Cenario {
  const tipos: TipoNo[] = ["inicio", "etapa", "subprocesso", "decisao", "fim", "raia"];
  const nodes = tipos.map((tipo, i) => ({
    ...criarElemento(tipo, { x: i * 330, y: 0 }, { nodes: [], edges: [] }),
    id: tipo,
  }));
  return { nodes, edges: [] };
}

test("dois cliques: escolhe e desmarca origem, rejeita destinos inválidos e limpa a origem ao ligar", () => {
  const cenario = cenarioDeTeste();
  for (const id of ["fim", "raia", "inexistente"]) {
    assert.deepEqual(cliqueParaConectar(cenario, null, id), { origemId: null, conexao: null });
  }
  assert.deepEqual(cliqueParaConectar(cenario, null, "etapa"), { origemId: "etapa", conexao: null });
  assert.deepEqual(cliqueParaConectar(cenario, "etapa", "etapa"), { origemId: null, conexao: null });
  assert.deepEqual(cliqueParaConectar(cenario, "apagada", "etapa"), { origemId: "etapa", conexao: null });
  for (const id of ["inicio", "raia", "inexistente"]) {
    assert.deepEqual(cliqueParaConectar(cenario, "etapa", id), { origemId: "etapa", conexao: null });
  }
  const conexao = { source: "etapa", target: "subprocesso", sourceHandle: null, targetHandle: null };
  assert.deepEqual(cliqueParaConectar(cenario, "etapa", "subprocesso"), { origemId: null, conexao });
  const ligado = adicionarLigacao(cenario, conexao);
  assert.equal(ligado.edges.length, 1);
  assert.deepEqual(ligado.edges[0].data, { rotulo: "", tipo: "normal" });
  assert.deepEqual(cliqueParaConectar(ligado, "etapa", "subprocesso"), { origemId: "etapa", conexao: null });
  assert.equal(adicionarLigacao(ligado, { ...conexao, targetHandle: "topo" }), ligado);
});

test("decisão: cliques usam direita e baixo, com rótulos da mesma regra do arraste", () => {
  const cenario = cenarioDeTeste();
  const primeira = cliqueParaConectar(cenario, "decisao", "etapa");
  const comSim = adicionarLigacao(cenario, primeira.conexao!);
  const segunda = cliqueParaConectar(comSim, "decisao", "fim");
  const comNao = adicionarLigacao(comSim, segunda.conexao!);
  assert.deepEqual(comNao.edges.map((e) => [e.sourceHandle, e.data?.rotulo]), [[null, "Sim"], ["baixo", "Não"]]);

  const porArraste = adicionarLigacao(cenario, { source: "decisao", target: "etapa", sourceHandle: "baixo" });
  assert.equal(porArraste.edges[0].data?.rotulo, "Sim");
  assert.equal(cliqueParaConectar(porArraste, "decisao", "fim").conexao?.sourceHandle, null);
});

test("reconexão: rejeita auto-ligação, duplicata, ponta inválida e a mesma posição", () => {
  const cenario = cenarioDeTeste();
  const aresta = { id: "editar", source: "etapa", target: "subprocesso", data: { rotulo: "Revisar", tipo: "retorno" as const }, animated: true };
  cenario.edges = [aresta, { id: "outra", source: "etapa", target: "fim" }];
  const propor = (target: string, source = "etapa") => validarReconexao(cenario, aresta.id, { source, target });
  for (const alvo of ["etapa", "fim", "inicio", "raia", "subprocesso", "inexistente"]) assert.equal(propor(alvo), null);
  assert.equal(propor("subprocesso", "fim"), null);
  assert.equal(propor("subprocesso", "raia"), null);
  assert.equal(validarReconexao(cenario, "inexistente", { source: "etapa", target: "decisao" }), null);
  assert.equal(novaLigacao(cenario, { source: "fim", target: "etapa" }), null);

  const resultado = validarReconexao(cenario, aresta.id, { source: "etapa", target: "subprocesso", targetHandle: "topo" });
  assert.equal(resultado?.aresta, aresta);
  assert.deepEqual(resultado?.conexao, { source: "etapa", target: "subprocesso", sourceHandle: null, targetHandle: "topo" });
});

test("store: repetir uma ligação mantém o cenário intacto e não ocupa um passo de desfazer", () => {
  const cenario = cenarioDeTeste();
  const fluxo = { ...criarFluxo("[TESTE] Conectar"), atual: cenario };
  const cliente = { ...criarCliente("[TESTE] Conectar"), fluxos: [fluxo] };
  useBlueprint.setState({ dados: { versao: VERSAO_DADOS, clientes: [cliente] }, clienteId: cliente.id, fluxoId: fluxo.id, cenario: "atual", carregamento: "ok" });
  const s = useBlueprint.getState();
  s.limparHistorico();
  const antes = useBlueprint.getState().dados;
  s.atualizarCenarioAberto((c) => adicionarLigacao(c, { source: "fim", target: "etapa" }));
  assert.equal(useBlueprint.getState().dados, antes);
  assert.equal(useBlueprint.getState().podeDesfazer, false);
  const conexao = { source: "etapa", target: "subprocesso" };
  s.atualizarCenarioAberto((c) => adicionarLigacao(c, conexao));
  s.atualizarCenarioAberto((c) => adicionarLigacao(c, conexao));
  assert.equal(s.desfazer(), true);
  assert.equal(useBlueprint.getState().dados?.clientes[0].fluxos[0].atual, cenario);
  assert.equal(useBlueprint.getState().podeDesfazer, false);
});

test("desenho exportável: usa as âncoras legadas e respeita a saída inferior e a entrada superior", () => {
  const cenario = cenarioDeTeste();
  const formas = layoutDesenho(cenario).formas;
  const a = formas.find((f) => f.id === "etapa")!;
  const b = formas.find((f) => f.id === "subprocesso")!;
  const padrao = rotaOrtogonal(a, b, null, null);
  assert.deepEqual(padrao[0], { x: a.x + a.largura, y: a.y + a.altura / 2 });
  assert.deepEqual(padrao.at(-1), { x: b.x, y: b.y + b.altura / 2 });
  const vertical = rotaOrtogonal(a, b, "baixo-s", "topo");
  assert.deepEqual(vertical[0], { x: a.x + a.largura / 2, y: a.y + a.altura });
  assert.ok(vertical[1].y > vertical[0].y);
  assert.deepEqual(vertical.at(-1), { x: b.x + b.largura / 2, y: b.y });
  assert.ok(vertical.at(-2)!.y < b.y);
  assert.ok(vertical.slice(1).every((p, i) => p.x === vertical[i].x || p.y === vertical[i].y));
  const decisao = formas.find((f) => f.id === "decisao")!;
  const rotaNao = rotaOrtogonal(decisao, b, "baixo", null);
  assert.deepEqual(rotaNao[0], { x: decisao.x + decisao.largura / 2, y: decisao.y + decisao.altura });
});

test("validação da decisão aceita ambos os pontos de saída e rejeita duplicata do mesmo ramo", () => {
  const cenario = cenarioDeTeste();
  const direita = { source: "decisao", target: "etapa", sourceHandle: null, targetHandle: null };
  const baixo = { ...direita, sourceHandle: "baixo", targetHandle: "topo" };
  assert.deepEqual(validarLigacao(cenario, direita), direita);
  assert.deepEqual(validarLigacao(cenario, baixo), baixo);
  assert.equal(validarLigacao(cenario, { ...baixo, sourceHandle: "baixo-s" }), null);

  const comSaida = adicionarLigacao(cenario, baixo);
  assert.equal(validarLigacao(comSaida, { ...baixo, targetHandle: null }), null);
  assert.deepEqual(validarLigacao(comSaida, direita), direita);
  assert.deepEqual(validarLigacao(comSaida, baixo, comSaida.edges[0].id), baixo);

  assert.equal(novaLigacao(comSaida, direita)?.data?.rotulo, "Não");
  comSaida.edges[0].data = { rotulo: "Aprovado", tipo: "normal" };
  assert.equal(novaLigacao(comSaida, direita)?.data?.rotulo, "Sim");
});
