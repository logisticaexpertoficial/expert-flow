import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// B1–B8 — painel lateral da atividade: só apresentação (sem mudar modelo/cálculo).
const painel = readFileSync(new URL("../src/components/PainelEtapa.tsx", import.meta.url), "utf8");
const comp = readFileSync(new URL("../src/components/ComposicaoCaixa.tsx", import.meta.url), "utf8");
const dica = readFileSync(new URL("../src/components/Dica.tsx", import.meta.url), "utf8");

test("Bloco 5: Nome → Cargo → Vezes/mês → Sistemas → Recursos → Avançado → custo", () => {
  const atividade = painel.slice(painel.indexOf("const comp = composicaoAtividade"));
  const renderizado = atividade.slice(0, atividade.indexOf("<ComposicaoCaixa")) +
    comp.slice(comp.indexOf("  return ("), comp.indexOf("{meio &&")) +
    atividade.slice(atividade.indexOf("meio={"), atividade.indexOf('data-testid="custo-atividade"')) +
    comp.slice(comp.indexOf('{meio &&'), comp.indexOf("function Eixo")) +
    atividade.slice(atividade.indexOf('data-testid="custo-atividade"'));
  const marcadores = ['aria-label="Nome do elemento"', 'aria-label="Cargo"', "Vezes / mês", 'testid="sistemas-etapa"', 'testid="recursos-etapa"', 'data-testid="avancado-atividade"', 'aria-label="Modo de execução"', 'data-testid="custo-atividade"'];
  const ordem = marcadores.map((m) => renderizado.indexOf(m));
  assert.ok(ordem.every((i, k) => i >= 0 && (k === 0 || i > ordem[k - 1])), `ordem: ${ordem}`);
  assert.match(atividade, /sticky bottom-0/);
  const avancado = comp.slice(comp.indexOf('data-testid="avancado-atividade"'), comp.indexOf("function Eixo"));
  assert.ok(avancado.indexOf('aria-label="Modo de execução"') < avancado.indexOf("Sobrescrever custo/hora"));
  assert.ok(avancado.indexOf("Sobrescrever custo/hora") < avancado.indexOf("Também envolvidos"));
});

test("B3: vínculos sem título antigo, complexidade, contadores ou totais; Gerenciar só no seletor", () => {
  assert.doesNotMatch(comp, /Composição da caixa|nivel-complexidade|Gente ·|Recursos ·|Sistemas ·/);
  assert.match(comp, /aria-label="Vínculos da atividade"/);
  assert.doesNotMatch(comp, /Nenhum vínculo nesta seção|valorTitulo|custo\.pessoasMensal/);
  assert.match(comp, /`\+ \$\{rotulo\}`/);
  assert.match(comp, /<option value="__gerenciar">Gerenciar cargos…<\/option>/);
  assert.match(comp, /e\.target\.value === "__gerenciar" \? gerenciar\("gente"\)/);
  assert.doesNotMatch(comp.slice(0, comp.indexOf("function Vincular")), /<button[^>]+onClick=\{\(\) => gerenciar/);
  const v = comp.slice(comp.indexOf("function Vincular"));
  assert.ok(v.indexOf("{rotuloGerenciar}") > v.indexOf('role="group"'));
  assert.ok(v.indexOf("{rotuloGerenciar}") > v.indexOf('border-t border-gray-100'));
  assert.match(comp, /data-testid="regra-sistemas-painel"/);
  assert.match(painel, /<Dica[^>]+texto=\{formulaPremissa\(custo\)\}[^>]+testid="formula-premissa"/);
});

test("B4/B5: textos longos em ⓘ; Avançado recolhido com indicador", () => {
  assert.match(dica, /title=\{texto\}/);
  assert.match(dica, /aria-label=\{`Sobre \$\{assunto\}`\}/);
  assert.doesNotMatch(comp, /<details[^>]*data-testid="avancado-atividade"[^>]*\bopen\b/);
  assert.match(comp, /avancado-indicador/);
  assert.match(comp, /d.modo !== "manual"/);
  assert.match(comp, /envolvidos.length > 0/);
  assert.match(comp, /<IconeModo modo=\{d.modo\}/);
  assert.match(comp, /Sobrescrever custo\/hora do cargo/);
  assert.match(comp, /Também envolvidos/);
});

test("B6/B7: custo grande + linha; detalhe só com 2 componentes; mensalidade/recursos 1× no fluxo", () => {
  assert.match(painel, /custo\.pessoasMensal > 0 && custo\.usoMensal > 0/);
  assert.match(painel, /formatarBRL\(custo\.anual, "ano"\)\} · \{formatarHoras\(custo\.horasMes\)\}\/mês · /);
  assert.match(painel, /conta 1× no fluxo, não na atividade/);
  assert.match(painel, /contam 1× no fluxo, não na atividade/);
  assert.doesNotMatch(painel, /Pessoas \/ mês:|Total \/ mês:/);
});

test("B8: excluir só pelo ⋯ (menuitem) com confirmação e desfazer", () => {
  assert.match(painel, /role="menuitem"/);
  assert.match(painel, /title="Mais ações da atividade"/);
  assert.match(painel, /confirmar\(`Excluir \$\{artigo\} \$\{nome\}/);
  assert.match(painel, /avisarExclusao\(/);
});
