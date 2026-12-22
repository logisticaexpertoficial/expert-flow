import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { sugestoesAutomacao } from "../src/lib/sugestoes.ts";
import { criarProposto } from "../src/lib/operacoes.ts";
import { alternarSugestao, criarPropostoComSugestoes, economiaDasMarcadas, topoDeCusto } from "../src/lib/criarGuiado.ts";

const semProposto = () => {
  const c = criarDadosExemplo().clientes[0];
  const f = { ...c.fluxos[0], proposto: null } as typeof c.fluxos[0];
  delete (f as { estadoProposto?: unknown }).estadoProposto;
  return { c, f };
};

test("UX-30: topo de custo ordena do mais caro, só atividades, e % soma ~100 sobre o total das atividades", () => {
  const { c, f } = semProposto();
  const t = topoDeCusto(resumoCenario(f.atual, c), 10);
  assert.ok(t.length > 0);
  for (let i = 1; i < t.length; i++) assert.ok(t[i - 1].mensal >= t[i].mensal);
  const soma = t.reduce((s, l) => s + l.pct, 0);
  assert.ok(Math.abs(soma - 100) <= t.length, `soma ${soma}`);
  assert.equal(topoDeCusto(resumoCenario(f.atual, c), 2).length, Math.min(2, t.length));
});

test("UX-30: sem sugestão marcada, o resultado é exatamente o criarProposto de sempre", () => {
  const { f } = semProposto();
  assert.deepEqual(criarPropostoComSugestoes(f, []), criarProposto(f));
});

test("UX-30: com sugestão marcada o Proposto ganha a mudança, o Atual não muda e a economia bate com o motor", () => {
  const { c, f } = semProposto();
  const sug = sugestoesAutomacao(f, c).sugestoes;
  assert.ok(sug.length > 0, "o exemplo precisa ter ao menos uma sugestão");
  const atualAntes = JSON.stringify(f.atual);
  const novo = criarPropostoComSugestoes(f, [sug[0]]);
  assert.equal(JSON.stringify(novo.atual), atualAntes);
  assert.equal(novo.estadoProposto, "rascunho");
  const no = novo.proposto!.nodes.find((n) => n.id === sug[0].noId)!;
  assert.equal(no.data.tempoMinutos, sug[0].tempoDepois);
  assert.equal(no.data.sugestaoAplicada?.id, sug[0].id);
  const cmp = compararCenarios(novo.atual, novo.proposto!, c);
  assert.ok(Math.abs(cmp.economiaPessoasMensal - sug[0].economiaMensal) < 0.01, `economia ${cmp.economiaPessoasMensal} vs ${sug[0].economiaMensal}`);
});

test("UX-30: duas sugestões da mesma atividade não valem juntas; economia soma só as marcadas", () => {
  const { c, f } = semProposto();
  const sug = sugestoesAutomacao(f, c).sugestoes;
  const m1 = alternarSugestao(new Set(), sug, sug[0].id);
  assert.ok(m1.has(sug[0].id));
  const m2 = alternarSugestao(m1, sug, sug[0].id);
  assert.equal(m2.size, 0);
  const mesmoNo = sug.find((s) => s.id !== sug[0].id && s.noId === sug[0].noId);
  if (mesmoNo) {
    const m3 = alternarSugestao(m1, sug, mesmoNo.id);
    assert.ok(m3.has(mesmoNo.id) && !m3.has(sug[0].id));
  }
  assert.ok(Math.abs(economiaDasMarcadas(m1, sug) - sug[0].economiaMensal) < 1e-9);
  assert.equal(economiaDasMarcadas(new Set(), sug), 0);
});

test("UX-30: todos os pontos de entrada abrem o diálogo; ninguém mais cria o Proposto direto", () => {
  for (const arq of ["BarraFluxo", "MenuCelular", "WorkflowCanvas"]) {
    const src = readFileSync(new URL(`../src/components/${arq}.tsx`, import.meta.url), "utf8");
    assert.doesNotMatch(src, /atualizarFluxo\([^)]*criarProposto\)/, `${arq} ainda cria direto`);
    assert.match(src, /abrirCriarProposto|definirCriarProposto/, `${arq} não abre o diálogo`);
  }
  const dlg = readFileSync(new URL("../src/components/CriarPropostoDialog.tsx", import.meta.url), "utf8");
  assert.match(dlg, /useFocoNoModal\(modal, ativo\)/);
  assert.match(dlg, /role="dialog"/);
});
