import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expandirPtBR } from "./fontePtBR.ts";

// B1–B8 — painel lateral da atividade: só apresentação (sem mudar modelo/cálculo).
const ler = (nome: string) => expandirPtBR(readFileSync(new URL(`../src/components/${nome}.tsx`, import.meta.url), "utf8"));
const painel = ler("PainelEtapa");
const comp = ler("VinculosAtividade");
const taxa = ler("TaxaDaAtividade");
const dica = ler("Dica");

test("ordem do painel: nome → tempo e vezes → quem faz e com o quê → custo/hora → custo", () => {
  const atividade = painel.slice(painel.indexOf("const comp = composicaoAtividade"));
  const ordem = ['aria-label="Nome do elemento"', "Vezes / mês", "<VinculosAtividade", "<TaxaDaAtividade", 'data-testid="custo-atividade"'].map((m) => atividade.indexOf(m));
  assert.ok(ordem.every((i, k) => i >= 0 && (k === 0 || i > ordem[k - 1])), `ordem: ${ordem}`);
  assert.match(atividade, /sticky bottom-0/);
  assert.match(painel, /<Dica[^>]+texto=\{formulaPremissa\(custo\)\}[^>]+testid="formula-premissa"/);
});

test("linhas na ordem da leitura; modo sempre visível; custo/hora próprio recolhido", () => {
  assert.deepEqual([...comp.matchAll(/\{ id: "(\w+)", get rotulo/g)].map((m) => m[1]), ["responsavel", "participam", "recursos", "sistemas"]);
  assert.match(comp, /role="radiogroup" aria-label="Modo de execução"/);
  assert.doesNotMatch(comp, /<details/);
  assert.match(taxa, /<details data-testid="taxa-da-atividade"/);
  assert.doesNotMatch(taxa, /<details[^>]*\bopen\b/);
  assert.match(dica, /aria-label=\{`Sobre \$\{assunto\}`\}/);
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
