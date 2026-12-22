import { test } from "node:test";
import assert from "node:assert/strict";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { criarElemento } from "../src/lib/elementos.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { erroReferencia } from "../src/lib/subprocessos.ts";
import { novoRecurso } from "../src/lib/recursos.ts";
import type { Fluxo } from "../src/lib/tipos.ts";

function preparar() {
  const c = criarCliente("Teste");
  c.sistemas = [{ id: "s", nome: "Sistema", logo: null, custoMensal: 100, custoPorUso: 2 }];
  c.recursos = [{ ...novoRecurso("r", 1), quantidade: 1, horasPrevistas: 10, modoCusto: "hora", custoHora: 5 }];
  const fluxos = ["A", "B", "C", "D"].map((nome) => criarFluxo(nome));
  c.fluxos = fluxos;
  for (const f of fluxos) {
    const n = criarElemento("etapa", { x: 0, y: 0 }, f.atual);
    Object.assign(n.data, { tempoMinutos: 60, frequenciaMensal: 1, custoHoraManual: 60, sistemaIds: ["s"], recursoIds: ["r"] });
    f.atual.nodes.push(n);
  }
  function ligar(pai: Fluxo, destino?: string) {
    const n = criarElemento("subprocesso", { x: 0, y: 0 }, pai.atual);
    n.data.fluxoRefId = destino ?? null;
    pai.atual.nodes.push(n);
  }
  return { c, fluxos, ligar };
}

test("Bloco 3: diamante conta pessoas, uso, tempo e equipamentos 1×", () => {
  const { c, fluxos: [a, b, d1, d], ligar } = preparar();
  ligar(a, b.id); ligar(a, d1.id); ligar(b, d.id); ligar(d1, d.id);
  const r = resumoCenario(a.atual, c);
  assert.equal(r.pessoasMensal, 240);
  assert.equal(r.usoMensal, 8);
  assert.equal(r.horasMes, 4);
  assert.equal(r.cicloMinutos, 240);
  assert.equal(r.sistemasMensal, 100);
  assert.equal(r.equipamentosMensal, 50);
  assert.equal(r.totalMensal, 398);
});

test("Bloco 3: mesmo filho em dois nós e neto contam 1×", () => {
  const { c, fluxos: [a, b, , d], ligar } = preparar();
  ligar(a, b.id); ligar(a, b.id); ligar(b, d.id);
  const r = resumoCenario(a.atual, c);
  assert.equal(r.pessoasMensal, 180);
  assert.equal(r.horasMes, 3);
  assert.equal(r.subprocessos[0].noIds.length, 2);
});

test("Bloco 3: ciclo importado ignora retorno e avisa sem somar a raiz novamente", () => {
  const { c, fluxos: [a, b], ligar } = preparar();
  ligar(a, b.id); ligar(b, a.id);
  assert.match(erroReferencia(c, a.id, b.id)!, /ciclo/);
  const r = resumoCenario(a.atual, c);
  assert.equal(r.pessoasMensal, 120);
  assert.ok(r.avisosSubprocessos.some((x) => /Ciclo/.test(x)));
});

test("Bloco 3: outro cliente, inexistente e vazio não somam", () => {
  const { c, fluxos: [a], ligar } = preparar();
  a.atual.nodes = [];
  const externo = criarFluxo("Outro cliente");
  const outro = criarCliente("Outro"); outro.fluxos = [externo];
  ligar(a, externo.id); ligar(a, "inexistente"); ligar(a);
  const r = resumoCenario(a.atual, c);
  assert.equal(r.totalMensal, 0);
  assert.equal(r.horasMes, 0);
  assert.equal(r.avisosSubprocessos.length, 2);
  assert.ok(erroReferencia(c, a.id, externo.id));
  a.atual.nodes = a.atual.nodes.filter((n) => !n.data.fluxoRefId);
  assert.equal(resumoCenario(a.atual, c).avisosSubprocessos.length, 0);
});
