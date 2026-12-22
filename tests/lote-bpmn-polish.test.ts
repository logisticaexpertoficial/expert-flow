import assert from "node:assert/strict";
import { test } from "node:test";
import { consolidarCenario, deltasAtividades, diagnosticoCenario, premissasCenario } from "../src/lib/consolidado.ts";
import { atividadesDoCenario, custoEtapa, resumoCenario } from "../src/lib/custos.ts";
import { criarCacheCustosCanvas } from "../src/lib/custosCanvas.ts";
import { ALTURA_CAIXA, LARGURA_CAIXA, PASSO_TITULO, layoutDesenho, layoutTituloAtividade } from "../src/lib/desenho.ts";
import { criarElemento } from "../src/lib/elementos.ts";
import { criarClienteModeloArmazemReferencia } from "../src/lib/modeloArmazemReferencia.ts";
import { criarClienteDeModelo } from "../src/lib/modelos.ts";
import { resumoExecutivo } from "../src/lib/relatorio.ts";
import { resumoHoras } from "../src/lib/relatorioHoras.ts";
import { ORDEM_TIPOS_ATIVIDADE } from "../src/lib/tipoAtividade.ts";
import type { Cliente, Fluxo } from "../src/lib/tipos.ts";

function clienteComTipos(cliente: Cliente, preencher: boolean): Cliente {
  const copia = structuredClone(cliente);
  for (const fluxo of copia.fluxos) {
    for (const nome of ["atual", "proposto"] as const) {
      const cenario = fluxo[nome];
      if (!cenario) continue;
      const deslocamento = nome === "proposto" ? 1 : 0;
      atividadesDoCenario(cenario).forEach(({ data }, i) => {
        if (preencher) data.tipoAtividade = ORDEM_TIPOS_ATIVIDADE[(i + deslocamento) % ORDEM_TIPOS_ATIVIDADE.length];
        else delete data.tipoAtividade;
      });
    }
  }
  return copia;
}

function resultadosDeCusto(fluxo: Fluxo, cliente: Cliente) {
  const cacheCanvas = criarCacheCustosCanvas(cliente);
  const relatorio = resumoExecutivo(fluxo, cliente);
  const oportunidades = relatorio.oportunidades.map(({ id, nome, mensal, completo, frequenciaMensal, pontuacao, noProposto }) => ({
    id, nome, mensal, completo, frequenciaMensal, pontuacao,
    noProposto: noProposto?.situacao === "mantida"
      ? { situacao: noProposto.situacao, mensal: noProposto.mensal, reducao: noProposto.reducao }
      : noProposto,
  }));
  return {
    cenarios: (["atual", "proposto"] as const).map((nome) => {
      const cenario = fluxo[nome];
      if (!cenario) return null;
      const outroNome = nome === "atual" ? "proposto" : "atual";
      const outro = fluxo[outroNome];
      return {
        atividades: atividadesDoCenario(cenario).map((n) => custoEtapa(n, cliente)),
        canvas: cacheCanvas(cenario),
        custos: resumoCenario(cenario, cliente, undefined, nome),
        consolidado: consolidarCenario(cenario, cliente, outro && { cenario: outro, nome: outroNome }),
        diagnostico: diagnosticoCenario(cenario, cliente, nome),
        premissas: premissasCenario(outro ? [cenario, outro] : [cenario], cliente),
      };
    }),
    deltas: fluxo.proposto && deltasAtividades(fluxo.atual, fluxo.proposto, cliente),
    relatorio: { ...relatorio, oportunidades },
    horas: resumoHoras(fluxo, cliente),
  };
}

for (const [nome, criar] of [["CD Exemplo", () => criarClienteDeModelo("cd-exemplo")], ["Armazém de referência", criarClienteModeloArmazemReferencia]] as const) {
  test(`${nome}: tipos BPMN não interferem nos custos, diagnósticos e valores dos relatórios de Atual e Proposto`, () => {
    const cliente = criar();
    const semTipos = clienteComTipos(cliente, false);
    const comTipos = clienteComTipos(cliente, true);
    assert.ok(cliente.fluxos.some((fluxo) => fluxo.proposto));
    semTipos.fluxos.forEach((fluxo, i) => {
      assert.deepEqual(resultadosDeCusto(comTipos.fluxos[i], comTipos), resultadosDeCusto(fluxo, semTipos), fluxo.nome);
    });
  });
}

test("desenho: mantém os nomes completos e reserva altura para todas as linhas", () => {
  for (const titulo of ["Tratar divergência por e-mail com fornecedor", "Atualizar saldo por endereço na planilha"]) {
    const { linhas, fonte, altura } = layoutTituloAtividade(titulo, LARGURA_CAIXA);
    assert.equal(linhas.join(" "), titulo);
    assert.ok(linhas.length > 1 && linhas.length <= 4);
    assert.equal(fonte, 12);
    assert.equal(altura, ALTURA_CAIXA + (linhas.length - 1) * PASSO_TITULO);
  }

  const palavraLonga = "W".repeat(150);
  const { linhas, fonte, altura } = layoutTituloAtividade(palavraLonga, LARGURA_CAIXA);
  assert.equal(linhas.join(""), palavraLonga);
  assert.ok(linhas.every((linha) => linha.length * fonte <= LARGURA_CAIXA - 20));
  assert.equal(fonte, 11);
  assert.equal(altura, ALTURA_CAIXA + (linhas.length - 1) * PASSO_TITULO);
});

test("desenho: âncoras laterais e inferiores acompanham a altura do card multilinha", () => {
  const cenario = { nodes: [], edges: [] };
  const atividade = criarElemento("etapa", { x: 0, y: 0 }, cenario);
  atividade.data.label = "Tratar divergência por e-mail com fornecedor";
  const direita = criarElemento("etapa", { x: 300, y: 0 }, cenario);
  const abaixo = criarElemento("etapa", { x: 0, y: 240 }, cenario);
  const { formas, ligacoes } = layoutDesenho({
    nodes: [atividade, direita, abaixo],
    edges: [
      { id: "lateral", source: atividade.id, target: direita.id },
      { id: "vertical", source: atividade.id, target: abaixo.id, sourceHandle: "baixo-s", targetHandle: "topo" },
    ],
  });
  const [a, , b] = formas;
  assert.ok(a.altura > ALTURA_CAIXA);
  const centroX = a.x + a.largura / 2;
  assert.ok(ligacoes[0].d.startsWith(`M ${a.x + a.largura} ${a.y + a.altura / 2} L `));
  assert.ok(ligacoes[1].d.startsWith(`M ${centroX} ${a.y + a.altura} L `));
  assert.ok(ligacoes[1].d.endsWith(` L ${centroX} ${b.y}`));
});
