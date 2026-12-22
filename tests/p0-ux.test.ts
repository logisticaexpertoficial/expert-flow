import test from "node:test";
import assert from "node:assert/strict";
import { criarFluxoComEsqueleto } from "../src/lib/fluxoInicial.ts";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { lerSessao, gravarSessao, resolverSessao, CHAVE_SESSAO } from "../src/lib/sessao.ts";
import { ajusteParaVisivel } from "../src/lib/areaSegura.ts";
import { resumoCenario } from "../src/lib/custos.ts";

test("UX-06: fluxo novo nasce com Início → Atividade → Fim ligados, sem sobreposição", () => {
  const f = criarFluxoComEsqueleto("Recebimento");
  assert.deepEqual(f.atual.nodes.map((n) => n.type), ["inicio", "etapa", "fim"]);
  assert.equal(f.atual.edges.length, 2);
  assert.equal(f.atual.edges[0].source, f.atual.nodes[0].id);
  assert.equal(f.atual.edges[1].target, f.atual.nodes[2].id);
  const xs = f.atual.nodes.map((n) => n.position.x);
  assert.ok(xs[0] < xs[1] && xs[1] < xs[2]);
  assert.equal(f.proposto, null);
  assert.equal(f.atual.nodes[1].data.tempoMinutos, 0); // não inventa tempo nem frequência
  assert.equal(f.atual.nodes[1].data.frequenciaMensal, 0);
  // criarFluxo continua vazio (importação, modelos e subprocessos)
  assert.equal(criarFluxo("V").atual.nodes.length, 0);
});

test("UX-06: o esqueleto não altera a fórmula: só a atividade padrão tem custo", () => {
  const c = criarCliente("X");
  const f = criarFluxoComEsqueleto("A");
  const r = resumoCenario(f.atual, c);
  assert.equal(r.totalMensal, 0); // sem cargo/custo/hora cadastrado, o valor é 0 e não inventa R$
});

function clienteCom(ids: string[][]) {
  const c = criarCliente("C");
  c.fluxos = ids[0].map((n) => ({ ...criarFluxo(n), id: n }));
  return c;
}

test("UX-05: sessão válida é restaurada (cliente, fluxo, cenário e visão)", () => {
  const c = clienteCom([["f1", "f2"]]);
  c.fluxos[1].proposto = { nodes: [], edges: [] };
  const r = resolverSessao([criarCliente("outro"), c], { clienteId: c.id, fluxoId: "f2", cenario: "proposto", visao: "comparativo" });
  assert.deepEqual(r, { clienteId: c.id, fluxoId: "f2", cenario: "proposto", visao: "comparativo" });
});

test("UX-05: ids que não existem mais caem no padrão (primeiro cliente/fluxo, Atual)", () => {
  const c = clienteCom([["f1"]]);
  const r = resolverSessao([c], { clienteId: "sumiu", fluxoId: "sumiu", cenario: "proposto", visao: "tabela" });
  assert.deepEqual(r, { clienteId: c.id, fluxoId: "f1", cenario: "atual", visao: "desenho" });
  assert.deepEqual(resolverSessao([c], null), { clienteId: c.id, fluxoId: "f1", cenario: "atual", visao: "desenho" });
  assert.equal(resolverSessao([], null).clienteId, null);
});

test("UX-05: Proposto/comparativo guardados mas sem Proposto agora → Atual/desenho; Visão do cliente é lembrada", () => {
  const c = clienteCom([["f1"]]);
  assert.deepEqual(resolverSessao([c], { clienteId: c.id, fluxoId: "f1", cenario: "proposto", visao: "comparativo" }), { clienteId: c.id, fluxoId: "f1", cenario: "atual", visao: "desenho" });
  assert.equal(resolverSessao([c], { clienteId: c.id, fluxoId: null, cenario: "atual", visao: "desenho" }).fluxoId, null);
});

test("UX-05: leitura/gravação tolera lixo e armazenamento ausente", () => {
  const m = new Map<string, string>();
  const arm = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  assert.equal(lerSessao(arm), null);
  m.set(CHAVE_SESSAO, "{lixo");
  assert.equal(lerSessao(arm), null);
  gravarSessao(arm, { clienteId: "a", fluxoId: "b", cenario: "proposto", visao: "tabela" });
  assert.deepEqual(lerSessao(arm), { clienteId: "a", fluxoId: "b", cenario: "proposto", visao: "tabela" });
  assert.equal(lerSessao(null), null);
  assert.doesNotThrow(() => gravarSessao(null, { clienteId: null, fluxoId: null, cenario: "atual", visao: "desenho" }));
});

test("UX-01: elemento sob painel é deslocado para área livre; já visível não mexe; não cabe → null", () => {
  const canvas = { left: 0, top: 0, right: 1000, bottom: 600 };
  const paleta = { left: 0, top: 0, right: 60, bottom: 300 };
  const legenda = { left: 40, top: 500, right: 400, bottom: 600 };
  const livre = { left: 400, top: 200, right: 600, bottom: 300 };
  assert.equal(ajusteParaVisivel(livre, canvas, [paleta, legenda]), null);
  const sob = { left: 10, top: 520, right: 210, bottom: 600 };
  const aj = ajusteParaVisivel(sob, canvas, [paleta, legenda])!;
  assert.ok(aj);
  const novo = { left: sob.left + aj.dx, top: sob.top + aj.dy, right: sob.right + aj.dx, bottom: sob.bottom + aj.dy };
  for (const p of [paleta, legenda]) assert.ok(novo.right <= p.left - 8 || novo.left >= p.right + 8 || novo.bottom <= p.top - 8 || novo.top >= p.bottom + 8);
  assert.ok(novo.left >= 16 && novo.bottom <= 584);
  const fora = { left: 1200, top: 100, right: 1400, bottom: 200 };
  assert.ok(ajusteParaVisivel(fora, canvas, [])!.dx < 0);
  assert.equal(ajusteParaVisivel(sob, { left: 0, top: 0, right: 100, bottom: 100 }, []), null);
});

import { iniciaisCargo } from "../src/lib/coresCargo.ts";
import { semSoltarVazio } from "../src/lib/historico.ts";

test("UX-09: iniciais ignoram prefixo entre colchetes e nunca ficam vazias", () => {
  assert.equal(iniciaisCargo("[TESTE] Recepcionista"), "R");
  assert.equal(iniciaisCargo("[TESTE] Analista Financeiro"), "AF");
  assert.equal(iniciaisCargo("[R] Gerente administrativo"), "GA");
  assert.equal(iniciaisCargo("[SÓ PREFIXO]"), "SP"); // só prefixo: mantém o texto, mas a inicial é a letra, não o colchete
  assert.equal(iniciaisCargo("Vendedor Comercial"), "VC");
  assert.equal(iniciaisCargo(""), "?");
});

test("UX-07: soltar sem mover (clique) não é edição; arrasto real e teclado continuam", () => {
  const vazio = { type: "position", dragging: false, id: "a" };
  assert.deepEqual(semSoltarVazio([vazio], false), []);
  assert.deepEqual(semSoltarVazio([vazio], true), [vazio]); // havia arrasto pendente: é o fim do arrasto
  const tecla = { type: "position", dragging: false, id: "a", position: { x: 1, y: 2 } };
  assert.deepEqual(semSoltarVazio([tecla], false), [tecla]);
  const select = { type: "select", id: "a", selected: true };
  assert.deepEqual(semSoltarVazio([select, vazio], false), [select]);
});

import { formatarVariacao, variacaoDeCusto } from "../src/lib/formato.ts";

test("UX-13: ↓ é economia, ↑ é aumento, sem sinais de − ou +; zero fica neutro", () => {
  assert.deepEqual(variacaoDeCusto(8980), { tipo: "economia", seta: "↓", abs: 8980 });
  assert.deepEqual(variacaoDeCusto(-220), { tipo: "aumento", seta: "↑", abs: 220 });
  assert.deepEqual(variacaoDeCusto(0.001), { tipo: "igual", seta: "", abs: 0 });
  assert.deepEqual(variacaoDeCusto(NaN), { tipo: "igual", seta: "", abs: 0 });
  const eco = formatarVariacao(8980), aum = formatarVariacao(-220), zero = formatarVariacao(0);
  assert.match(eco, /^↓\s+R\$\s*8\.980,00$/);
  assert.match(aum, /^↑\s+R\$\s*220,00$/);
  assert.ok(!/[−+-]/.test(eco + aum + zero));
  assert.match(formatarVariacao(-2.5, (n) => `${n} h`), /^↑\s+2.5 h$/);
});

// UX-14 — Visão do cliente em quatro respostas (sem fórmula nova; oportunidades não somam o total).
import { comparativoCliente, resumoCliente } from "../src/lib/cliente.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
test("UX-14: comparativoCliente bate com o resumo e não soma oportunidades como independentes", () => {
  const cliente = criarDadosExemplo().clientes[0];
  const r = resumoCliente(cliente);
  const c = comparativoCliente(cliente);
  assert.equal(c.fluxosComProposto, 1);
  assert.equal(c.economia, r.economiaProposto);
  assert.equal(c.atual - c.proposto, r.economiaProposto);
  assert.ok(c.oportunidades.length > 0 && c.oportunidades.length <= 5);
  for (let i = 1; i < c.oportunidades.length; i++) assert.ok(Math.abs(c.oportunidades[i - 1].economiaMensal) >= Math.abs(c.oportunidades[i].economiaMensal));
  const semProposto = { ...cliente, fluxos: cliente.fluxos.map((f) => ({ ...f, proposto: null })) };
  const v = comparativoCliente(semProposto);
  assert.equal(v.fluxosComProposto, 0);
  assert.equal(v.economia, 0);
  assert.deepEqual(v.oportunidades, []);
});
