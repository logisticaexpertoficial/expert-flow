import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { adicionarProxima } from "../src/lib/proximaAtividade.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { criarElemento } from "../src/lib/elementos.ts";
import { expandirPtBR } from "./fontePtBR.ts";

const base = () => { const c = criarDadosExemplo().clientes[0]; return { c, f: c.fluxos[0] }; };

test("UX-28: cria UMA atividade e UMA ligação saindo da origem, selecionada e sem tocar nas outras", () => {
  const { f } = base();
  const origem = f.atual.nodes[0];
  const antes = JSON.stringify(f.atual);
  const r = adicionarProxima(f.atual, origem.id)!;
  assert.ok(r);
  assert.equal(JSON.stringify(f.atual), antes, "não muta o cenário recebido");
  assert.equal(r.cenario.nodes.length, f.atual.nodes.length + 1);
  assert.equal(r.cenario.edges.length, f.atual.edges.length + 1);
  const novo = r.cenario.nodes.find((n) => n.id === r.novoId)!;
  assert.equal(novo.type, "etapa");
  assert.equal(novo.selected, true);
  assert.equal(r.cenario.nodes.filter((n) => n.selected).length, 1);
  const lig = r.cenario.edges.find((e) => e.target === r.novoId)!;
  assert.equal(lig.source, origem.id);
  // as demais atividades continuam iguais (mesmos dados e posição)
  for (const n of f.atual.nodes) {
    const m = r.cenario.nodes.find((x) => x.id === n.id)!;
    assert.deepEqual(m.data, n.data);
    // só o destino e o que está à direita dele são empurrados; o resto fica onde estava
    assert.ok(m.position.x === n.position.x || m.position.x > n.position.x);
    assert.equal(m.position.y, n.position.y);
  }
});

test("UX-28: o novo card nasce à direita da origem e não cobre nenhum outro card", () => {
  const { f } = base();
  const origem = f.atual.nodes[0];
  const r = adicionarProxima(f.atual, origem.id)!;
  const novo = r.cenario.nodes.find((n) => n.id === r.novoId)!;
  assert.ok(novo.position.x > origem.position.x);
  for (const n of r.cenario.nodes) {
    if (n.id === novo.id) continue;
    const cobre = Math.abs(n.position.x - novo.position.x) < 208 && Math.abs(n.position.y - novo.position.y) < 100;
    assert.ok(!cobre, `cobre ${n.id}`);
  }
});

test("UX-28: só parte de atividade; origem inexistente ou decisão/fim não cria nada", () => {
  const { f } = base();
  assert.equal(adicionarProxima(f.atual, "nao-existe"), null);
  const decisao = criarElemento("decisao", { x: 0, y: 0 }, f.atual);
  assert.equal(adicionarProxima({ ...f.atual, nodes: [...f.atual.nodes, decisao] }, decisao.id), null);
});

test("N12: a atividade nova nasce com tempo e frequência em branco (como o esqueleto), sem custo inventado", () => {
  const { c, f } = base();
  const r = adicionarProxima(f.atual, f.atual.nodes[0].id)!;
  const nova = r.cenario.nodes.find((n) => n.id === r.novoId)!.data;
  assert.equal(nova.tempoMinutos, 0);
  assert.equal(nova.frequenciaMensal, 0);
  assert.ok(Math.abs(resumoCenario(r.cenario, c).totalMensal - resumoCenario(f.atual, c).totalMensal) < 0.01);
});

test("UX-28: só soma o custo da atividade nova; o resto do motor não muda", () => {
  const { c, f } = base();
  const antes = resumoCenario(f.atual, c);
  const r = adicionarProxima(f.atual, f.atual.nodes[0].id)!;
  const depois = resumoCenario(r.cenario, c);
  const nova = r.cenario.nodes.find((n) => n.id === r.novoId)!.data;
  const esperado = ((nova.tempoMinutos / 60) * (c.cargos.find((x) => x.id === nova.cargoId)?.custoHora ?? 0)) * nova.frequenciaMensal;
  assert.ok(Math.abs(depois.totalMensal - antes.totalMensal - esperado) < 0.01);
});

test("UX-28: o botão só aparece no card selecionado, fora da edição rápida, e um clique grava num único passo", () => {
  const src = expandirPtBR(readFileSync(new URL("../src/components/NoEtapa.tsx", import.meta.url), "utf8"));
  assert.match(src, /selected && !editando && cliente &&/);
  assert.match(src, /aria-label="Adicionar próxima atividade"/);
  assert.equal((src.match(/atualizarCenarioAberto\(/g) ?? []).length, 1, "uma gravação só (um passo de desfazer)");
});

test("N1: origem com uma saída para um elemento à direita recebe a atividade NO MEIO (origem → nova → destino), sem ramo solto", async () => {
  const { criarFluxoComEsqueleto } = await import("../src/lib/fluxoInicial.ts");
  const { checarFluxo } = await import("../src/lib/checarFluxo.ts");
  const c = base().c;
  const f = criarFluxoComEsqueleto("X");
  const [ini, ativ, fim] = f.atual.nodes;
  const r = adicionarProxima(f.atual, ativ.id)!;
  const arestas = r.cenario.edges.map((e) => `${e.source}>${e.target}`);
  assert.equal(r.cenario.edges.length, f.atual.edges.length + 1);
  assert.ok(arestas.includes(`${ativ.id}>${r.novoId}`));
  assert.ok(arestas.includes(`${r.novoId}>${fim.id}`));
  assert.ok(!arestas.includes(`${ativ.id}>${fim.id}`), "a ligação antiga foi reencaixada");
  const nova = r.cenario.nodes.find((n) => n.id === r.novoId)!;
  const novoFim = r.cenario.nodes.find((n) => n.id === fim.id)!;
  assert.ok(nova.position.x > ativ.position.x && novoFim.position.x > nova.position.x + 208, "o Fim foi empurrado para depois da nova");
  assert.equal(r.cenario.nodes.find((n) => n.id === ini.id)!.position.x, ini.position.x);
  // sem problemas novos de estrutura (todo elemento continua ligado)
  const sem = (cen: typeof f.atual) => checarFluxo(cen, c).filter((p) => /ligad|sem (entrada|sa[ií]da)|desconect/i.test(JSON.stringify(p))).length;
  assert.ok(sem(r.cenario) <= sem(f.atual));
});

test("N1: com duas saídas (ou decisão) continua criando ramo; Ctrl+Z é um passo (um único cenário novo)", () => {
  const { f } = base();
  const o = f.atual.nodes[0];
  const extra = { ...o, id: "ex1", position: { x: 900, y: 400 }, data: { ...o.data, label: "ex1" } };
  const extra2 = { ...o, id: "ex2", position: { x: 900, y: 600 }, data: { ...o.data, label: "ex2" } };
  const cen = { nodes: [...f.atual.nodes, extra, extra2], edges: [
    { id: "a", source: o.id, target: "ex1", data: { rotulo: "", tipo: "normal" } },
    { id: "b", source: o.id, target: "ex2", data: { rotulo: "", tipo: "normal" } },
  ] };
  const r = adicionarProxima(cen as never, o.id)!;
  assert.equal(r.cenario.edges.length, 3);
  assert.ok(r.cenario.edges.some((e) => e.id === "a") && r.cenario.edges.some((e) => e.id === "b"));
});
