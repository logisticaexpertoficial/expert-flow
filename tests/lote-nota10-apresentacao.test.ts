import assert from "node:assert/strict";
import { test } from "node:test";
import { decomporEconomia } from "../src/lib/apresentacaoEconomia.ts";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { layoutTituloAtividade } from "../src/lib/desenho.ts";
import { criarClienteModeloArmazemReferencia } from "../src/lib/modeloArmazemReferencia.ts";
import { gravarVisaoFluxo, lerVisaoFluxo } from "../src/lib/sessao.ts";

test("a visão começa no Atual e a escolha é local ao cliente e ao fluxo", () => {
  const valores = new Map<string, string>();
  const armazem = {
    getItem: (chave: string) => valores.get(chave) ?? null,
    setItem: (chave: string, valor: string) => { valores.set(chave, valor); },
  };
  const recebimento = { clienteId: "armazem", fluxoId: "recebimento", temProposto: true };
  const separacao = { ...recebimento, fluxoId: "separacao" };
  const padrao = { cenario: "atual", visao: "desenho" };
  assert.deepEqual(lerVisaoFluxo(armazem, recebimento), padrao);
  gravarVisaoFluxo(armazem, recebimento, { cenario: "atual", visao: "comparativo" });
  gravarVisaoFluxo(armazem, separacao, { cenario: "proposto", visao: "tabela" });
  assert.deepEqual(lerVisaoFluxo(armazem, recebimento), { cenario: "atual", visao: "comparativo" });
  assert.deepEqual(lerVisaoFluxo(armazem, separacao), { cenario: "proposto", visao: "tabela" });
  assert.deepEqual(lerVisaoFluxo(armazem, { ...recebimento, temProposto: false }), padrao);
  assert.deepEqual(lerVisaoFluxo(armazem, { ...recebimento, clienteId: "outro" }), padrao);
  assert.deepEqual(lerVisaoFluxo(null, recebimento), padrao);
});

test("as parcelas exibidas fecham em centavos a partir dos totais calculados", () => {
  const cliente = criarClienteModeloArmazemReferencia();
  const fluxo = cliente.fluxos[0];
  const comparacao = compararCenarios(fluxo.atual, fluxo.proposto!, cliente);
  const { pessoas, custosAdicionados, total } = decomporEconomia(comparacao.economiaPessoasMensal, comparacao.resultadoLiquidoMensal);
  assert.ok(custosAdicionados > 0);
  assert.equal(pessoas - custosAdicionados, total);
  assert.equal(total, Math.round(comparacao.resultadoLiquidoMensal * 100));
  assert.deepEqual(decomporEconomia(1.006, 0.994), { pessoas: 101, custosAdicionados: 2, total: 99 });
  assert.deepEqual(decomporEconomia(10, 20), { pessoas: 1000, custosAdicionados: -1000, total: 2000 });
});

test("o desenho cresce e mantém todas as palavras do nome longo", () => {
  const titulo = "Agendar e posicionar veículo na doca para descarregar e conferir os volumes recebidos";
  const layout = layoutTituloAtividade(titulo, 208);
  assert.equal(layout.linhas.join(" "), titulo);
  assert.ok(layout.altura > 84);
});
