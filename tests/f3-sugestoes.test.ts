import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicarSugestao, desfazerSugestao, MAX_SUGESTOES, sugestoesAutomacao, totalAplicado } from "../src/lib/sugestoes.ts";
import { lerRascunho, fluxoDeRascunho } from "../src/lib/rascunho.ts";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { criarCliente } from "../src/lib/operacoes.ts";
import { validarCliente } from "../src/lib/validacao.ts";
import type { Cliente, Fluxo } from "../src/lib/tipos.ts";

// F3: sugestões de automação no Proposto (a partir das etapas do Atual).

function cenario(): { cli: Cliente; f: Fluxo } {
  const cli = criarCliente("Sug");
  cli.cargos = [{ id: "c1", nome: "Assistente", custoHora: 40 }];
  const texto = [
    "Digitar pedido [Assistente] (10 min, 300x/mês)",
    "Conferir volumes [Assistente] (20 min, 200x/mês)",
    "Avisar cliente por WhatsApp [Assistente] (5 min, 300x/mês)",
    "Embalar caixas (5 min, 100x/mês)",
  ].join("\n");
  const f = fluxoDeRascunho(lerRascunho(texto, cli), cli);
  cli.fluxos = [f];
  return { cli, f };
}

test("sugestões: vêm do Atual, ordenadas por economia, com conta explícita", () => {
  const { cli, f } = cenario();
  const r = sugestoesAutomacao(f, cli);
  assert.ok(r.sugestoes.length >= 3 && r.sugestoes.length <= MAX_SUGESTOES);
  for (let i = 1; i < r.sugestoes.length; i++) assert.ok(r.sugestoes[i - 1].economiaMensal >= r.sugestoes[i].economiaMensal);
  for (const s of r.sugestoes) {
    const conta = ((s.tempoAntes - s.tempoDepois) / 60) * s.frequenciaMensal * s.custoHora;
    assert.ok(Math.abs(conta - s.economiaMensal) < 0.01, s.id);
    assert.equal(s.estado, "disponivel");
    assert.ok(f.atual.nodes.some((n) => n.id === s.noId));
  }
  const dig = r.sugestoes.find((s) => s.regraId === "digitacao")!;
  assert.equal(dig.tempoDepois, 3);
  assert.equal(dig.economiaMensal, 1400);
});

test("sugestões: atividade sem cargo vai para 'sem dados' (nunca R$ 0)", () => {
  const { cli, f } = cenario();
  const r = sugestoesAutomacao(f, cli);
  assert.ok(r.semDados.some((d) => /Embalar/.test(d.nome)));
  assert.ok(!r.sugestoes.some((s) => /Embalar/.test(s.atividade)));
  assert.ok(r.sugestoes.every((s) => s.economiaMensal > 0));
});

test("sugestões: aplicar cria o Proposto, muda só o nó alvo, idempotente e reflete no comparativo", () => {
  const { cli, f } = cenario();
  const s = sugestoesAutomacao(f, cli).sugestoes[0];
  const g = aplicarSugestao(f, s);
  assert.ok(g.proposto);
  assert.deepEqual(g.atual, f.atual, "Atual intacto");
  const alvo = g.proposto!.nodes.find((n) => n.id === s.noId)!;
  assert.equal(alvo.data.tempoMinutos, s.tempoDepois);
  assert.equal(alvo.data.modo, s.modoDepois);
  assert.equal(alvo.data.sugestaoAplicada?.id, s.id);
  assert.deepEqual(aplicarSugestao(g, s), g, "idempotente");
  assert.equal(totalAplicado(g), 1);
  assert.equal(sugestoesAutomacao(g, cli).sugestoes.find((x) => x.id === s.id)?.estado, "aplicada");
  const comp = compararCenarios(g.atual, g.proposto!, cli);
  assert.ok(Math.abs(comp.economiaPessoasMensal - s.economiaMensal) < 0.01, "economia do comparativo = da sugestão");
  assert.ok(validarCliente({ ...cli, fluxos: [g] }).ok);
});

test("sugestões: desfazer volta tempo e modo originais e remove a marca", () => {
  const { cli, f } = cenario();
  const [a, b] = sugestoesAutomacao(f, cli).sugestoes;
  let g = aplicarSugestao(f, a);
  g = aplicarSugestao(g, b);
  const h = desfazerSugestao(g, a.noId);
  const n = h.proposto!.nodes.find((x) => x.id === a.noId)!;
  const orig = f.atual.nodes.find((x) => x.id === a.noId)!;
  assert.equal(n.data.tempoMinutos, orig.data.tempoMinutos);
  assert.equal(n.data.modo, orig.data.modo);
  assert.equal(n.data.sugestaoAplicada, undefined);
  assert.equal(totalAplicado(h), 1, "a outra continua aplicada");
  assert.deepEqual(desfazerSugestao(h, a.noId), h, "desfazer de novo não faz nada");
});

test("sugestões: duas regras no mesmo nó preservam o 'antes' original", () => {
  const { cli, f } = cenario();
  const s = sugestoesAutomacao(f, cli).sugestoes[0];
  const orig = f.atual.nodes.find((x) => x.id === s.noId)!;
  const g = aplicarSugestao(aplicarSugestao(f, s), { ...s, id: "outra:" + s.noId, tempoDepois: 1 });
  const n = g.proposto!.nodes.find((x) => x.id === s.noId)!;
  assert.equal(n.data.sugestaoAplicada?.antes.tempoMinutos, orig.data.tempoMinutos);
  const h = desfazerSugestao(g, s.noId);
  assert.equal(h.proposto!.nodes.find((x) => x.id === s.noId)!.data.tempoMinutos, orig.data.tempoMinutos);
});

test("sugestões: nó removido do Proposto sai da lista (sem-alvo não é oferecido)", () => {
  const { cli, f } = cenario();
  const s = sugestoesAutomacao(f, cli).sugestoes[0];
  const g = aplicarSugestao(f, s);
  const sem = { ...g, proposto: { ...g.proposto!, nodes: g.proposto!.nodes.filter((n) => n.id !== s.noId) } };
  const r = sugestoesAutomacao(sem, cli);
  assert.equal(r.sugestoes.find((x) => x.id === s.id), undefined);
  assert.equal(r.semAlvo, 1);
  assert.ok(r.sugestoes.every((x) => x.estado !== "sem-alvo"));
  assert.deepEqual(aplicarSugestao(sem, s), sem);
});

test("sugestões: o máximo de 6 vale DEPOIS de tirar as sem-alvo (vagas não se perdem)", () => {
  const cli = criarCliente("Muitas");
  cli.cargos = [{ id: "c1", nome: "Assistente", custoHora: 40 }];
  const linhas = Array.from({ length: 9 }, (_, i) => `Digitar pedido ${i + 1} [Assistente] (${10 + i} min, 300x/mês)`);
  const f = fluxoDeRascunho(lerRascunho(linhas.join("\n"), cli), cli);
  cli.fluxos = [f];
  const antes = sugestoesAutomacao(f, cli);
  assert.equal(antes.sugestoes.length, MAX_SUGESTOES);
  assert.equal(antes.semAlvo, 0);
  // Cria o Proposto e remove dele as 3 atividades de maior economia (as que estavam no topo da lista).
  const g = aplicarSugestao(f, antes.sugestoes[0]);
  const removidas = new Set(antes.sugestoes.slice(0, 3).map((s) => s.noId));
  const sem = { ...g, proposto: { ...g.proposto!, nodes: g.proposto!.nodes.filter((n) => !removidas.has(n.id)) } };
  const depois = sugestoesAutomacao(sem, cli);
  assert.equal(depois.semAlvo, 3);
  assert.equal(depois.sugestoes.length, MAX_SUGESTOES, "6 sugestões acionáveis, não 3");
  assert.ok(depois.sugestoes.every((s) => s.estado === "disponivel" && !removidas.has(s.noId)));
  for (let i = 1; i < depois.sugestoes.length; i++)
    assert.ok(depois.sugestoes[i - 1].economiaMensal >= depois.sugestoes[i].economiaMensal);
});
