import { test } from "node:test";
import assert from "node:assert/strict";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { criarCliente, criarFluxo, duplicarCliente } from "../src/lib/operacoes.ts";
import type { Cenario } from "../src/lib/tipos.ts";
import { criarElemento } from "../src/lib/elementos.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { erroReferencia } from "../src/lib/subprocessos.ts";
test("subprocessos: soma integral, cenário, ciclo e referência excluída", () => {
  const c = criarDadosExemplo().clientes[0],
    filho = c.fluxos[0],
    pai = criarFluxo("[TESTE] Pai");
  c.fluxos.push(pai);
  const n = criarElemento("subprocesso", { x: 0, y: 0 }, pai.atual);
  n.data.fluxoRefId = filho.id;
  pai.atual.nodes.push(n);
  const valor = resumoCenario(filho.atual, c).totalMensal;
  assert.equal(resumoCenario(pai.atual, c).totalMensal, valor);
  assert.equal(erroReferencia(c, pai.id, filho.id), null);
  assert.match(erroReferencia(c, filho.id, pai.id)!, /ciclo/);
  filho.atual.nodes.push({
    ...n,
    id: "ciclo",
    data: { ...n.data, fluxoRefId: pai.id },
  });
  assert.ok(
    resumoCenario(pai.atual, c).avisosSubprocessos.some((a) =>
      a.includes("Ciclo"),
    ),
  );
  filho.atual.nodes.pop();
  c.fluxos = c.fluxos.filter((f) => f.id !== filho.id);
  assert.equal(resumoCenario(pai.atual, c).totalMensal, 0);
  assert.match(erroReferencia(c, pai.id, filho.id)!, /excluído/);
});
test("duplicar cliente remapeia referências entre seus fluxos", () => {
  const c = criarDadosExemplo().clientes[0],
    pai = criarFluxo("[TESTE] Pai");
  c.fluxos.push(pai);
  const n = criarElemento("subprocesso", { x: 0, y: 0 }, pai.atual);
  n.data.fluxoRefId = c.fluxos[0].id;
  pai.atual.nodes.push(n);
  const copia = duplicarCliente(c);
  assert.equal(
    copia.fluxos[1].atual.nodes[0].data.fluxoRefId,
    copia.fluxos[0].id,
  );
});

test("subprocessos: Proposto usa Proposto do filho, com retorno ao Atual quando ausente", () => {
  const c = criarDadosExemplo().clientes[0],
    filho = c.fluxos[0],
    pai = criarFluxo("[TESTE] Pai");
  c.fluxos.push(pai);
  const n = criarElemento("subprocesso", { x: 0, y: 0 }, pai.atual);
  n.data.fluxoRefId = filho.id;
  pai.atual.nodes.push(n);
  pai.proposto = structuredClone(pai.atual);
  filho.proposto = { nodes: [], edges: [] };
  assert.equal(resumoCenario(pai.proposto, c).totalMensal, 0);
  assert.ok(resumoCenario(pai.atual, c).totalMensal > 0);
  filho.proposto = null;
  assert.equal(
    resumoCenario(pai.proposto, c).totalMensal,
    resumoCenario(filho.atual, c).totalMensal,
  );
  pai.atual.nodes.push({ ...n, id: "repetida" });
  assert.equal(
    resumoCenario(pai.atual, c).totalMensal,
    resumoCenario(filho.atual, c).totalMensal,
  );
});

test("subprocessos: mensalidade de sistema conta 1× no pai (pai + filhos + neto compartilhado)", () => {
  const c = criarCliente("[TESTE] Mensalidade");
  c.cargos = [{ id: "cg", nome: "Operador", custoHora: 60 }];
  c.sistemas = [
    { id: "wms", nome: "WMS", logo: null, custoMensal: 1000, custoPorUso: 1 },
    { id: "erp", nome: "ERP", logo: null, custoMensal: 500, custoPorUso: null },
    { id: "tms", nome: "TMS", logo: null, custoMensal: 200, custoPorUso: null },
  ];
  const atividade = (cen: Cenario, sistemaIds: string[]) => {
    const n = criarElemento("etapa", { x: 0, y: 0 }, cen);
    n.data.cargoId = "cg";
    n.data.tempoMinutos = 30;
    n.data.frequenciaMensal = 10; // 0,5 h × 60 × 10 = R$ 300 de pessoas
    n.data.sistemaIds = sistemaIds;
    cen.nodes.push(n);
  };
  const sub = (cen: Cenario, alvo: string) => {
    const n = criarElemento("subprocesso", { x: 0, y: 0 }, cen);
    n.data.fluxoRefId = alvo;
    cen.nodes.push(n);
  };
  const neto = criarFluxo("Neto"), f1 = criarFluxo("Filho 1"), f2 = criarFluxo("Filho 2"), pai = criarFluxo("Pai");
  c.fluxos.push(neto, f1, f2, pai);
  atividade(neto.atual, ["tms", "wms"]);
  atividade(f1.atual, ["wms"]);
  sub(f1.atual, neto.id);
  atividade(f2.atual, ["wms", "erp"]);
  sub(f2.atual, neto.id);
  atividade(pai.atual, ["erp"]);
  sub(pai.atual, f1.id);
  sub(pai.atual, f2.id);

  const rf1 = resumoCenario(f1.atual, c);
  // Filho 1 sozinho: WMS + TMS uma vez cada, mesmo com o WMS também no neto.
  assert.equal(rf1.sistemasMensal, 1200);
  assert.deepEqual(rf1.sistemasConsolidados.map((s) => s.id), ["wms", "tms"]);
  assert.deepEqual(rf1.sistemas.map((s) => s.id), ["wms"]);

  const r = resumoCenario(pai.atual, c);
  // Atividades: pai + f1 + neto (via f1) + f2 + neto (via f2) = 4 × R$ 300 (neto 1×).
  assert.equal(r.pessoasMensal, 1200);
  // Por uso continua por execução: WMS em f1, f2 e no neto = 3 × 10 × R$ 1.
  assert.equal(r.usoMensal, 30);
  // Mensalidades: WMS + ERP + TMS, 1× cada (antes: 1.200 + 1.700 + 500 = 3.400).
  assert.equal(r.sistemasMensal, 1700);
  assert.deepEqual(r.sistemasConsolidados.map((s) => s.id), ["wms", "erp", "tms"]);
  assert.equal(r.totalMensal, 1200 + 30 + 1700);
  // Subprocessos acrescentam o total menos o custo direto do pai (300 + ERP 500).
  assert.equal(r.subprocessosMensal, r.totalMensal - 800);
  // Cada ramo recebe apenas os descendentes ainda não contados.
  assert.deepEqual(r.subprocessos.map((s) => s.totalMensal), [rf1.totalMensal, resumoCenario(f2.atual, c).totalMensal - resumoCenario(neto.atual, c).pessoasMensal - resumoCenario(neto.atual, c).usoMensal - 200]);
  // Sem subprocessos, nada muda em relação à regra 1× por fluxo.
  assert.equal(resumoCenario(neto.atual, c).sistemasMensal, 1200);
  assert.equal(resumoCenario(neto.atual, c).subprocessosMensal, 0);
});
