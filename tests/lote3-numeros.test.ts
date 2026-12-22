import { test } from "node:test";
import assert from "node:assert/strict";
import { comparativoCliente, resumoCliente } from "../src/lib/cliente.ts";
import { criarElemento } from "../src/lib/elementos.ts";
import { graficoCapa } from "../src/lib/graficoCapa.ts";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { resumoExecutivo } from "../src/lib/relatorio.ts";

function preparar() {
  const cliente = criarCliente("Cliente");
  const pai = criarFluxo("Ciclo");
  const filho = criarFluxo("Recebimento");
  cliente.fluxos = [pai, filho];
  for (const fluxo of cliente.fluxos) {
    const etapa = criarElemento("etapa", { x: 0, y: 0 }, fluxo.atual);
    Object.assign(etapa.data, { tempoMinutos: 60, frequenciaMensal: 1, custoHoraManual: 60 });
    fluxo.atual.nodes.push(etapa);
  }
  const sub = criarElemento("subprocesso", { x: 200, y: 0 }, pai.atual);
  sub.data.fluxoRefId = filho.id;
  pai.atual.nodes.push(sub);
  pai.proposto = structuredClone(pai.atual);
  filho.proposto = structuredClone(filho.atual);
  filho.proposto.nodes[0].data.tempoMinutos = 30;
  return { cliente, pai, filho };
}

test("cartões do cliente contam o filho uma vez e mantêm o Atual de quem não tem Proposto", () => {
  const { cliente, pai } = preparar();
  for (const quantidade of [2, 1]) {
    const c = comparativoCliente(cliente);
    assert.equal(c.fluxosComProposto, quantidade);
    assert.deepEqual([c.atual, c.proposto, c.economia, c.percentual], [120, 90, 30, 25]);
    assert.equal(c.atual, resumoCliente(cliente).totalMensal);
    assert.equal(c.proposto, resumoCliente(cliente, "proposto").totalMensal);
    assert.equal(c.economia, resumoCliente(cliente).economiaProposto);
    pai.proposto = null;
  }
});

for (const cenario of ["atual", "proposto"] as const) {
  test(`relatório e capa sinalizam duas atividades incompletas só no subprocesso do ${cenario}`, () => {
    const { cliente, pai, filho } = preparar();
    const alvo = filho[cenario]!;
    alvo.nodes.push(criarElemento("etapa", { x: 0, y: 100 }, alvo));
    alvo.nodes.push(criarElemento("etapa", { x: 0, y: 200 }, alvo));
    const r = resumoExecutivo(pai, cliente);
    assert.equal(r.atual.etapasIncompletas.length, 0);
    assert.equal(r.comp!.proposto.etapasIncompletas.length, 0);
    assert.deepEqual(r.pendencias, [{
      cenario, nome: "Subprocesso: Recebimento", quantidade: 2, texto: "2 atividades com custo incompleto",
    }]);
    assert.equal(graficoCapa(r.atual, r.comp!.proposto).incompleto, true);
    assert.equal(graficoCapa(r.atual, null).incompleto, cenario === "atual");
  });
}

test("o quadro fecha com o total sem somar novamente o detalhe de subprocessos", () => {
  const { cliente, pai } = preparar();
  const { linhas } = resumoExecutivo(pai, cliente);
  const detalhe = linhas.find((l) => l.informativa)!;
  assert.match(detalhe.rotulo, /subprocessos.*já incluídos/);
  assert.deepEqual([detalhe.atual, detalhe.proposto], [60, 30]);
  const parcelas = linhas.filter((l) => l.formato === "brl" && !l.total && !l.informativa);
  const total = linhas.find((l) => l.rotulo === "Total (R$/mês)")!;
  for (const campo of ["atual", "proposto", "reducao"] as const) {
    assert.equal(parcelas.reduce((s, l) => s + l[campo]!, 0), total[campo]);
  }
});

test("capa e premissas distinguem investimento ausente, com retorno e sem economia", () => {
  const { cliente, pai, filho } = preparar();
  const sem = resumoExecutivo(pai, cliente);
  assert.equal(sem.investimentoCapa, null);
  assert.match(sem.premissaInvestimento, /Sem investimento/);
  pai.investimentoUnico = 150;
  const com = resumoExecutivo(pai, cliente);
  assert.doesNotMatch(com.premissaInvestimento, /sem investimento/i);
  assert.match(com.investimentoCapa!, /150,00.*Retorno estimado em 5 meses/);
  filho.proposto = structuredClone(filho.atual);
  assert.match(resumoExecutivo(pai, cliente).investimentoCapa!, /não há retorno/);
  pai.proposto = null;
  assert.match(resumoExecutivo(pai, cliente).investimentoCapa!, /150,00.*cenário Proposto/);
});
