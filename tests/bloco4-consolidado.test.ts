import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { criarElemento } from "../src/lib/elementos.ts";
import { consolidarCenario } from "../src/lib/consolidado.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { composicaoCusto, economiaDoProposto } from "../src/lib/painel-fluxo.ts";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { subprocessosTabela } from "../src/lib/tabela.ts";
import { expandirPtBR } from "./fontePtBR.ts";

const ler = (nome: string) => expandirPtBR(readFileSync(new URL(`../src/components/${nome}.tsx`, import.meta.url), "utf8"));

function exemplo() {
  const cliente = criarCliente("Consolidado");
  cliente.sistemas = [{ id: "s", nome: "Sistema compartilhado", logo: null, custoMensal: 100, custoPorUso: 2 }];
  const pai = criarFluxo("Pai"), filho = criarFluxo("Filho");
  cliente.fluxos = [pai, filho];
  for (const fluxo of cliente.fluxos) {
    const atividade = criarElemento("etapa", { x: 0, y: 0 }, fluxo.atual);
    Object.assign(atividade.data, { tempoMinutos: 60, frequenciaMensal: 1, custoHoraManual: 60, sistemaIds: ["s"] });
    fluxo.atual.nodes.push(atividade);
    fluxo.proposto = structuredClone(fluxo.atual);
    fluxo.proposto.nodes[0].data.tempoMinutos = 30;
  }
  for (const cenario of [pai.atual, pai.proposto!]) {
    for (let i = 0; i < 2; i++) {
      const sub = criarElemento("subprocesso", { x: 300, y: i * 200 }, cenario);
      sub.data.fluxoRefId = filho.id;
      cenario.nodes.push(sub);
    }
  }
  return { cliente, pai };
}

test("Bloco 4: consolidado, painel, tabela, sidebar e comparação usam total canônico nos dois cenários", () => {
  const { cliente, pai } = exemplo();
  const comparativo = compararCenarios(pai.atual, pai.proposto!, cliente);
  for (const nome of ["atual", "proposto"] as const) {
    const cenario = nome === "atual" ? pai.atual : pai.proposto!;
    const resumo = resumoCenario(cenario, cliente);
    const consolidado = consolidarCenario(cenario, cliente, { cenario: nome === "atual" ? pai.proposto! : pai.atual, nome: nome === "atual" ? "proposto" : "atual" });
    assert.equal(resumo.totalMensal, nome === "atual" ? 224 : 164);
    assert.equal(resumo.sistemasMensal, 100);
    assert.equal(consolidado.totalMensal, resumo.totalMensal);
    assert.equal(comparativo[nome].totalMensal, resumo.totalMensal);
    assert.equal(composicaoCusto(resumo).reduce((s, p) => s + p.mensal, 0), resumo.totalMensal);
    assert.equal(subprocessosTabela(pai, nome, cliente).length, 1, "filho repetido é uma linha");
    assert.equal(consolidado.comparacao?.economiaMensal, 60);
    assert.equal(consolidado.cicloMinutos, nome === "atual" ? 120 : 60);
  }
  // Contrato dos pontos de exibição: nenhuma soma de linhas substitui o total canônico.
  for (const nome of ["PainelFluxo", "TabelaFluxo", "ListaFluxos"]) {
    const fonte = ler(nome);
    assert.match(fonte, /resumoCenario\(/);
    assert.match(fonte, /\.totalMensal/);
  }
  assert.match(ler("TabelaFluxo"), /formatarBRL\(resumo.totalMensal, "mês"\)/);
  assert.match(ler("PainelFluxo"), /formatarBRL\(r.totalMensal\)/);
});

test("Bloco 4: economia, aumento, igualdade e base zero", () => {
  assert.deepEqual(economiaDoProposto(100, 70), { mensal: 30, percentual: 30 });
  assert.deepEqual(economiaDoProposto(100, 120), { mensal: -20, percentual: -20 });
  assert.deepEqual(economiaDoProposto(100, 100), { mensal: 0, percentual: 0 });
  assert.deepEqual(economiaDoProposto(0, 20), { mensal: -20, percentual: null });
  assert.deepEqual(economiaDoProposto(0, 0), { mensal: 0, percentual: null });
  const card = ler("ConsolidadoFluxo");
  assert.match(card, /c\.comparacao\?\.aberto === "proposto" \? c\.comparacao : null/);
  assert.match(card, /sem base/);
  assert.match(ler("Comparativo"), /comparativo-economia-total/);
  assert.match(ler("Comparativo"), /bg-red-50/); // UX-13: aumento em vermelho
});

test("Bloco 4: fase mantém resumo e mobile mantém botão de expansão com total", () => {
  const fase = ler("PainelEtapa");
  for (const id of ["atividades", "gente", "recursos", "sistemas", "total"]) assert.ok(fase.includes(`resumo-raia-${id}`));
  assert.match(fase, /plural\(r.subprocessos, "subprocesso", "subprocessos"\)/);
  assert.match(ler("ConsolidadoFluxo"), /const \[aberto, setAberto\] = useState\(false\)/);
  const card = ler("ConsolidadoFluxo");
  assert.match(card, /onClick=\{\(\) => setAberto\(\(v\) => !v\)\}/);
  assert.match(card, /aria-expanded=\{aberto\}/);
  assert.match(card, /data-testid="consolidado-total"/);
});
