import { test } from "node:test";
import assert from "node:assert/strict";
import {
  acaoDoAtalho,
  desfazer,
  historicoVazio,
  JANELA_AGRUPAR_MS,
  LIMITE_HISTORICO,
  opcoesDasMudancas,
  refazer,
  registrar,
} from "../src/lib/historico.ts";
import { useBlueprint } from "../src/lib/store.ts";
import { aplicarSugestao, sugestoesAutomacao } from "../src/lib/sugestoes.ts";
import { fluxoDeRascunho, lerRascunho } from "../src/lib/rascunho.ts";
import { criarCliente } from "../src/lib/operacoes.ts";
import { VERSAO_DADOS, type Cliente } from "../src/lib/tipos.ts";

// Punch 10 — Desfazer/Refazer global.

const sel = { clienteId: null, fluxoId: null, cenario: "atual" as const };
const e = (v: number) => ({ valor: v, selecao: sel });
const proximaTarefa = () => new Promise((r) => setTimeout(r, 0));

test("historico: desfazer/refazer na ordem certa; nova ação limpa o refazer", () => {
  let h = historicoVazio<number>();
  h = registrar(h, e(0), { agora: 0 });
  h = registrar(h, e(1), { agora: 5000 });
  const d1 = desfazer(h, e(2))!;
  assert.equal(d1.entrada.valor, 1);
  const d2 = desfazer(d1.historico, e(1))!;
  assert.equal(d2.entrada.valor, 0);
  assert.equal(desfazer(d2.historico, e(0)), null);
  const r1 = refazer(d2.historico, e(0))!;
  assert.equal(r1.entrada.valor, 1);
  const novo = registrar(r1.historico, e(1), { agora: 9000 });
  assert.equal(novo.futuro.length, 0);
});

test("historico: agrupa mesma chave dentro da janela e o mesmo lote; limita a profundidade", () => {
  let h = historicoVazio<number>();
  h = registrar(h, e(0), { agora: 0, chave: "campo:1" });
  h = registrar(h, e(1), { agora: JANELA_AGRUPAR_MS - 1, chave: "campo:1" });
  assert.equal(h.passado.length, 1, "digitação seguida = um passo");
  h = registrar(h, e(2), { agora: JANELA_AGRUPAR_MS * 3, chave: "campo:1" });
  assert.equal(h.passado.length, 2, "pausa longa = novo passo");
  h = registrar(h, e(3), { agora: JANELA_AGRUPAR_MS * 3 + 1, chave: "campo:2" });
  assert.equal(h.passado.length, 3, "outro campo = novo passo");
  h = registrar(h, e(4), { agora: JANELA_AGRUPAR_MS * 3 + 2, mesmoLote: true });
  assert.equal(h.passado.length, 3, "mesma tarefa = um passo");
  let g = historicoVazio<number>();
  for (let i = 0; i < LIMITE_HISTORICO + 30; i++) g = registrar(g, e(i), { agora: i * 10_000 });
  assert.equal(g.passado.length, LIMITE_HISTORICO);
  assert.equal(g.passado[0].valor, 30, "descarta os mais antigos");
});

test("historico: atalhos Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y; nunca dentro de campo de texto", () => {
  const base = { ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, emCampoDeTexto: false };
  assert.equal(acaoDoAtalho({ ...base, key: "z", ctrlKey: true }), "desfazer");
  assert.equal(acaoDoAtalho({ ...base, key: "z", metaKey: true }), "desfazer");
  assert.equal(acaoDoAtalho({ ...base, key: "Z", ctrlKey: true, shiftKey: true }), "refazer");
  assert.equal(acaoDoAtalho({ ...base, key: "z", metaKey: true, shiftKey: true }), "refazer");
  assert.equal(acaoDoAtalho({ ...base, key: "y", ctrlKey: true }), "refazer");
  assert.equal(acaoDoAtalho({ ...base, key: "z" }), null);
  assert.equal(acaoDoAtalho({ ...base, key: "z", ctrlKey: true, altKey: true }), null);
  assert.equal(acaoDoAtalho({ ...base, key: "z", ctrlKey: true, emCampoDeTexto: true }), null);
});

test("historico: mudanças do React Flow — seleção/medição fora, arrastar agrupado, excluir é passo", () => {
  assert.deepEqual(opcoesDasMudancas([{ type: "select" }, { type: "dimensions" }]), { historico: false });
  assert.deepEqual(opcoesDasMudancas([{ type: "position", dragging: true }]), { chave: "arrastar" });
  assert.deepEqual(opcoesDasMudancas([{ type: "dimensions", resizing: true }]), { chave: "redimensionar" });
  assert.deepEqual(opcoesDasMudancas([{ type: "remove" }, { type: "select" }]), {});
});

function preparar(): Cliente {
  const cli = criarCliente("Undo");
  cli.cargos = [{ id: "c1", nome: "Assistente", custoHora: 40 }];
  const f = fluxoDeRascunho(
    lerRascunho(["Digitar pedido [Assistente] (10 min, 300x/mês)", "Conferir volumes [Assistente] (20 min, 200x/mês)"].join("\n"), cli),
    cli,
  );
  cli.fluxos = [f];
  useBlueprint.setState({
    dados: { versao: VERSAO_DADOS, clientes: [cli] },
    carregamento: "ok",
    // Sem IndexedDB no Node: "outra-aba" impede o timer de gravação (a lógica do histórico é a mesma).
    salvamento: "outra-aba",
    clienteId: cli.id,
    fluxoId: f.id,
    cenario: "atual",
    etapaSelecionadaId: null,
  });
  useBlueprint.getState().limparHistorico();
  return cli;
}
const fluxoAberto = () => {
  const s = useBlueprint.getState();
  return s.dados!.clientes.find((c) => c.id === s.clienteId)!.fluxos.find((f) => f.id === s.fluxoId)!;
};

test("store: aceitar sugestão → Ctrl+Z volta sem Proposto; Ctrl+Shift+Z reaplica", async () => {
  const cli = preparar();
  await proximaTarefa();
  const s = useBlueprint.getState();
  const f = fluxoAberto();
  const sug = sugestoesAutomacao(f, cli).sugestoes[0];
  s.atualizarFluxo(cli.id, f.id, (x) => aplicarSugestao(x, sug));
  s.selecionar({ cenario: "proposto" });
  assert.ok(fluxoAberto().proposto);
  assert.equal(useBlueprint.getState().podeDesfazer, true);
  await proximaTarefa();
  assert.equal(useBlueprint.getState().desfazer(), true);
  assert.ok(!fluxoAberto().proposto);
  assert.equal(useBlueprint.getState().cenario, "atual", "seleção cai no cenário que existe");
  assert.equal(useBlueprint.getState().podeRefazer, true);
  assert.equal(useBlueprint.getState().refazer(), true);
  assert.equal(fluxoAberto().proposto!.nodes.find((n) => n.id === sug.noId)!.data.sugestaoAplicada?.id, sug.id);
  assert.equal(useBlueprint.getState().refazer(), false);
  assert.equal(useBlueprint.getState().avisoHistorico?.tipo, "nada-refazer");
});

test("store: excluir nó (nós + ligações na mesma tarefa) desfaz num passo só", async () => {
  preparar();
  await proximaTarefa();
  const s = useBlueprint.getState();
  const antes = fluxoAberto().atual;
  const alvo = antes.nodes.find((n) => (n.type ?? "etapa") === "etapa")!;
  s.selecionar({ etapaSelecionadaId: alvo.id });
  s.atualizarCenarioAberto((c) => ({ ...c, edges: c.edges.filter((x) => x.source !== alvo.id && x.target !== alvo.id) }));
  s.atualizarCenarioAberto((c) => ({ ...c, nodes: c.nodes.filter((n) => n.id !== alvo.id) }));
  assert.ok(!fluxoAberto().atual.nodes.some((n) => n.id === alvo.id));
  assert.equal(useBlueprint.getState().etapaSelecionadaId, alvo.id);
  await proximaTarefa();
  useBlueprint.getState().desfazer();
  assert.deepEqual(fluxoAberto().atual, antes, "nós e ligações voltam juntos");
  useBlueprint.getState().refazer();
  assert.ok(!fluxoAberto().atual.nodes.some((n) => n.id === alvo.id));
  assert.equal(useBlueprint.getState().etapaSelecionadaId, null, "seleção de nó inexistente é limpa");
});

test("store: edição rápida agrupada por chave; seleção (historico:false) não entra; rascunho novo desfaz o fluxo criado", async () => {
  const cli = preparar();
  await proximaTarefa();
  const s = useBlueprint.getState();
  const original = fluxoAberto().atual.nodes.find((n) => (n.type ?? "etapa") === "etapa")!;
  for (const parcial of ["D", "Di", "Dig"]) {
    s.atualizarCenarioAberto(
      (c) => ({ ...c, nodes: c.nodes.map((n) => (n.id === original.id ? { ...n, data: { ...n.data, label: parcial } } : n)) }),
      { chave: "rotulo" },
    );
    await proximaTarefa();
  }
  s.atualizarCenarioAberto((c) => ({ ...c, nodes: c.nodes.map((n) => ({ ...n, selected: true })) }), { historico: false });
  await proximaTarefa();
  // Aplicar um rascunho como fluxo novo e abri-lo.
  const novo = fluxoDeRascunho(lerRascunho("Separar\nEmbalar", cli), cli);
  s.atualizarCliente(cli.id, (c) => ({ ...c, fluxos: [...c.fluxos, novo] }));
  s.selecionar({ fluxoId: novo.id });
  await proximaTarefa();
  assert.equal(useBlueprint.getState().desfazer(), true);
  assert.equal(useBlueprint.getState().dados!.clientes[0].fluxos.length, 1);
  assert.notEqual(useBlueprint.getState().fluxoId, novo.id, "volta para o fluxo que estava aberto");
  assert.equal(useBlueprint.getState().desfazer(), true);
  const n = fluxoAberto().atual.nodes.find((x) => x.id === original.id)!;
  assert.equal(n.data.label, original.data.label, "as 3 teclas viraram um passo só");
  assert.equal(useBlueprint.getState().desfazer(), false);
  assert.equal(useBlueprint.getState().avisoHistorico?.tipo, "nada-desfazer");
});

test("store: duas colagens na mesma tarefa ocupam passos independentes", async () => {
  preparar();
  await proximaTarefa();
  const s = useBlueprint.getState();
  const antes = fluxoAberto().atual;
  const original = antes.nodes.find((n) => (n.type ?? "etapa") === "etapa")!;
  const colar = (id: string) => s.atualizarCenarioAberto(
    (c) => ({ ...c, nodes: [...c.nodes, { ...original, id }] }),
    { passoIndependente: true },
  );

  colar("copia-1");
  const primeira = fluxoAberto().atual;
  colar("copia-2");

  assert.equal(s.desfazer(), true);
  assert.deepEqual(fluxoAberto().atual, primeira);
  assert.equal(s.desfazer(), true);
  assert.deepEqual(fluxoAberto().atual, antes);
  assert.equal(s.refazer(), true);
  assert.deepEqual(fluxoAberto().atual, primeira);
  assert.equal(s.refazer(), true);
  assert.equal(fluxoAberto().atual.nodes.at(-1)?.id, "copia-2");
});
