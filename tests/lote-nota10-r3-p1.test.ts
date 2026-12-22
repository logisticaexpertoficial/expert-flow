import assert from "node:assert/strict";
import { test } from "node:test";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { decomporEconomia } from "../src/lib/apresentacaoEconomia.ts";
import { criarClienteDeModelo, criarCopiaModelo } from "../src/lib/modelos.ts";
import { resumoExecutivo } from "../src/lib/relatorio.ts";
import { aplicarSugestao, desfazerSugestao, sugestoesAutomacao } from "../src/lib/sugestoes.ts";

test("cópia do armazém concilia atividades, totais e relatório ao aplicar e desfazer três sugestões", () => {
  const modelo = criarClienteDeModelo("armazem");
  const original = structuredClone(modelo);
  const [copia] = criarCopiaModelo([], modelo, "Armazém de teste");
  const fluxo = copia.fluxos[0];

  function conferir(f: typeof fluxo) {
    const cliente = { ...copia, fluxos: copia.fluxos.map((item) => item.id === f.id ? f : item) };
    const c = compararCenarios(f.atual, f.proposto!, cliente);
    const relatorio = resumoExecutivo(f, cliente);
    for (const lado of ["atual", "proposto"] as const) {
      const atividades = c.etapas.reduce((soma, etapa) => soma + (etapa[lado]?.mensal ?? 0), 0);
      const resumo = c[lado];
      assert.ok(Math.abs(atividades + resumo.sistemasMensal + resumo.equipamentosMensal - resumo.totalMensal) < 1e-8);
      assert.equal(relatorio.linhas.find((linha) => linha.rotulo === "Total (R$/mês)")?.[lado], resumo.totalMensal);
    }
    assert.equal(c.atual.totalMensal - c.proposto.totalMensal, c.resultadoLiquidoMensal);
    assert.equal(relatorio.manchete.valorMensal, c.resultadoLiquidoMensal);
    assert.equal(relatorio.manchete.valorAnual, 12 * c.resultadoLiquidoMensal);
    const parcelas = decomporEconomia(c.economiaPessoasMensal, c.resultadoLiquidoMensal);
    assert.equal(parcelas.pessoas - parcelas.custosAdicionados, parcelas.total);
    return c;
  }

  const antes = conferir(fluxo);
  const sugestoes = sugestoesAutomacao(fluxo, copia).sugestoes.slice(0, 3);
  assert.equal(sugestoes.length, 3);
  let editado = fluxo;
  let total = antes.proposto.totalMensal;
  for (const sugestao of sugestoes) {
    editado = aplicarSugestao(editado, sugestao);
    const c = conferir(editado);
    assert.ok(c.proposto.totalMensal < total, sugestao.atividade);
    assert.equal(c.etapas.find((e) => e.id === "r2")?.proposto?.mensal, 113.5);
    total = c.proposto.totalMensal;
  }

  editado = JSON.parse(JSON.stringify(editado)) as typeof fluxo;
  assert.equal(conferir(editado).proposto.totalMensal, total);
  for (const sugestao of sugestoes) {
    editado = desfazerSugestao(editado, sugestao.noId);
    const c = conferir(editado);
    assert.ok(c.proposto.totalMensal > total);
    total = c.proposto.totalMensal;
  }
  assert.equal(total, antes.proposto.totalMensal);
  assert.deepEqual(editado, fluxo);
  assert.deepEqual(modelo, original);
});

test("sugestão antiga que encareceu a validação do ASN continua disponível para desfazer", () => {
  const cliente = criarClienteDeModelo("armazem");
  const fluxo = cliente.fluxos[0];
  const antiga = {
    id: "conferencia:r2",
    noId: "r2",
    titulo: "Conferência por leitura",
    tempoDepois: 8,
    modoDepois: "sistema" as const,
  };
  assert.equal(aplicarSugestao(fluxo, antiga), fluxo);
  const salvo = structuredClone(fluxo);
  const asn = salvo.proposto!.nodes.find((n) => n.id === antiga.noId)!;
  asn.data.sugestaoAplicada = {
    id: antiga.id,
    titulo: antiga.titulo,
    antes: { tempoMinutos: asn.data.tempoMinutos, modo: asn.data.modo },
  };
  asn.data.tempoMinutos = antiga.tempoDepois;
  asn.data.modo = antiga.modoDepois;
  const aplicada = sugestoesAutomacao(salvo, cliente).sugestoes.find((s) => s.id === antiga.id);
  assert.equal(aplicada?.estado, "aplicada");
  assert.equal(aplicada.economiaMensal, -752.5);
  assert.deepEqual(desfazerSugestao(salvo, antiga.noId), fluxo);
});
