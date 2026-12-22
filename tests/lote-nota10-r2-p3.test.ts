import assert from "node:assert/strict";
import { test } from "node:test";
import { criarElemento } from "../src/lib/elementos.ts";
import { secoesVisiveis, tituloCenariosRelatorio, TODAS_SECOES } from "../src/lib/modelosRelatorio.ts";
import { criarCliente, criarFluxo, criarProposto } from "../src/lib/operacoes.ts";
import { resumoExecutivo, variacaoHoras } from "../src/lib/relatorio.ts";
import { sugestoesAutomacao, transicaoModo } from "../src/lib/sugestoes.ts";
import { INFO_TIPO_ATIVIDADE } from "../src/lib/tipoAtividade.ts";

test("oportunidades usam o tipo efetivo e sugestões mostram o modo de execução", () => {
  const cliente = criarCliente("Cliente");
  const fluxo = criarFluxo("Conferência");
  const atividade = criarElemento("etapa", { x: 0, y: 0 }, fluxo.atual);
  Object.assign(atividade.data, {
    label: "Divergência?",
    tipoAtividade: "decisao",
    tempoMinutos: 30,
    frequenciaMensal: 100,
    custoHoraManual: 60,
  });
  fluxo.atual.nodes.push(atividade);

  const proposto = criarProposto(fluxo);
  proposto.proposto!.nodes[0].data.tipoAtividade = "recebimento";
  const [oportunidade] = resumoExecutivo(proposto, cliente).oportunidades;
  assert.equal(INFO_TIPO_ATIVIDADE[oportunidade.tipo].rotulo, "Regra / verificação");
  assert.equal(oportunidade.noProposto?.situacao, "mantida");
  assert.equal(oportunidade.noProposto.tipo, "recebimento");

  const [sugestao] = sugestoesAutomacao(proposto, cliente).sugestoes;
  assert.equal(sugestao.regraId, "padronizar");
  assert.equal(transicaoModo(sugestao), "Manual → Híbrida");

  delete atividade.data.tipoAtividade;
  atividade.data.sistemaIds = ["sistema-legado"];
  assert.equal(resumoExecutivo(fluxo, cliente).oportunidades[0].tipo, "sistema");
});

test("relatório sem Proposto tem cabeçalho Atual e omite seções comparativas", () => {
  assert.equal(tituloCenariosRelatorio(false), "Atual");
  assert.equal(tituloCenariosRelatorio(true), "Atual × Proposto");
  const secoes = secoesVisiveis(TODAS_SECOES, { temProposto: false, temPendencias: false });
  assert.ok(secoes.has("sumario"));
  assert.ok(secoes.has("oportunidades"));
  for (const secao of ["comparativo", "fluxoProposto", "custosProposto"] as const) {
    assert.ok(!secoes.has(secao));
  }
});

test("relatório com Proposto mantém a comparação quando a economia é zero", () => {
  const cliente = criarCliente("Cliente");
  const fluxo = criarProposto(criarFluxo("Conferência"));
  const { comp } = resumoExecutivo(fluxo, cliente);

  assert.ok(comp);
  assert.equal(comp.resultadoLiquidoMensal, 0);
  assert.equal(tituloCenariosRelatorio(!!comp), "Atual × Proposto");
  const secoes = secoesVisiveis(TODAS_SECOES, { temProposto: !!comp, temPendencias: false });
  assert.ok(secoes.has("comparativo"));
  assert.ok(secoes.has("fluxoProposto"));
  assert.ok(secoes.has("custosProposto"));
});

test("tempo e modo anteriores vêm juntos do Atual ou do Proposto editado", () => {
  const cliente = criarCliente("Cliente");
  const fluxo = criarFluxo("Operação");
  const etapa = criarElemento("etapa", { x: 0, y: 0 }, fluxo.atual);
  Object.assign(etapa.data, { label: "Separar caixas", modo: "manual", tempoMinutos: 30, frequenciaMensal: 100, custoHoraManual: 60 });
  fluxo.atual.nodes.push(etapa);
  const antes = (f: typeof fluxo) => {
    const [s] = sugestoesAutomacao(f, cliente).sugestoes;
    return [s.tempoAntes, s.modoAntes];
  };
  assert.deepEqual(antes(fluxo), [30, "manual"]);
  const editado = criarProposto(fluxo);
  Object.assign(editado.proposto!.nodes[0].data, { modo: "hibrida", tempoMinutos: 20 });
  assert.deepEqual(antes(editado), [20, "hibrida"]);
});

test("relatório mostra horas adicionais em módulo quando o Proposto aumenta o tempo", () => {
  assert.deepEqual(variacaoHoras(-12), { rotulo: "Horas adicionais", horas: 12 });
  assert.deepEqual(variacaoHoras(12), { rotulo: "Horas liberadas", horas: 12 });
});
