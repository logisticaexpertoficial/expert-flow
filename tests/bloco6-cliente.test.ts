import { test } from "node:test";
import assert from "node:assert/strict";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { criarElemento } from "../src/lib/elementos.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { resumoCliente, filtrarFluxos, ordenarFluxos } from "../src/lib/cliente.ts";
import { novoRecurso } from "../src/lib/recursos.ts";
import { criarFluxoDoSubprocesso } from "../src/lib/criarSubprocesso.ts";
function preparar() {
  const c = criarCliente("Cliente");
  c.sistemas = [{ id: "s", nome: "ERP", logo: null, custoMensal: 100, custoPorUso: 2 }];
  c.recursos = [{ ...novoRecurso("r", 1), quantidade: 1, horasPrevistas: 10, modoCusto: "hora", custoHora: 5 }];
  c.fluxos = [criarFluxo("Árvore"), criarFluxo("Beta")];
  for (const f of c.fluxos) {
    const n = criarElemento("etapa", { x: 0, y: 0 }, f.atual);
    Object.assign(n.data, { tempoMinutos: 60, frequenciaMensal: 1, custoHoraManual: 60, sistemaIds: ["s"], recursoIds: ["r"] });
    f.atual.nodes.push(n);
  }
  return c;
}
test("cliente deduplica mensalidades e equipamentos sem alterar totais de fluxos", () => {
  const c = preparar(); const antes = structuredClone(c);
  const r = resumoCliente(c);
  assert.equal(r.totalMensal, 274);
  assert.equal(r.somaSemDeduplicar, 424);
  assert.equal(r.economiaDeduplicacao, 150);
  assert.deepEqual(r.sistemasCompartilhados[0].fluxos, ["Árvore", "Beta"]);
  assert.deepEqual(c, antes);
  assert.deepEqual(c.fluxos.map((f) => resumoCenario(f.atual, c).totalMensal), [212, 212]);
});
test("pai não duplica filho no cliente; dois subprocessos mantêm regra A e total do pai", () => {
  const c = preparar(); const [pai, filho] = c.fluxos;
  const ligar = () => { const n = criarElemento("subprocesso", { x: 0, y: 0 }, pai.atual); n.data.fluxoRefId = filho.id; pai.atual.nodes.push(n); };
  ligar(); const antes = resumoCenario(pai.atual, c);
  assert.equal(antes.totalMensal, 274);
  assert.equal(resumoCliente(c).totalMensal, 274);
  ligar(); const depois = resumoCenario(pai.atual, c);
  assert.equal(depois.totalMensal, antes.totalMensal);
  assert.equal(depois.cicloMinutos, antes.cicloMinutos);
  assert.equal(resumoCliente(c).totalMensal, 274);
  assert.equal(resumoCliente(c).somaSemDeduplicar, 486);
});
test("economia considera apenas fluxos com proposto, inclusive economia negativa", () => {
  const c = preparar(); const f = c.fluxos[0];
  f.proposto = structuredClone(f.atual); f.proposto.nodes[0].data.tempoMinutos = 30;
  assert.equal(resumoCliente(c).economiaProposto, 30);
  assert.equal(resumoCliente(c).fluxos[1].economia, null);
  f.proposto.nodes[0].data.tempoMinutos = 120;
  assert.equal(resumoCliente(c).economiaProposto, -60);
});
test("lista ordena sem mutar e busca sem acentos", () => {
  const c = preparar(); c.fluxos[1].atual.nodes[0].data.tempoMinutos = 120;
  assert.deepEqual(ordenarFluxos(c.fluxos, "nome", c).map((f) => f.nome), ["Árvore", "Beta"]);
  assert.equal(ordenarFluxos(c.fluxos, "custo", c)[0].nome, "Beta");
  assert.equal(c.fluxos[0].nome, "Árvore");
  assert.equal(filtrarFluxos(c.fluxos, " ARV ")[0].nome, "Árvore");
  assert.equal(filtrarFluxos(c.fluxos, "inexistente").length, 0);
});
test("vazio não apresenta custo e criação vincula filho sem mutação", () => {
  const c = criarCliente("Vazio"); const f = criarFluxo("Pai"); c.fluxos = [f];
  assert.equal(resumoCliente(c).temDadosCusto, false);
  const n = criarElemento("subprocesso", { x: 0, y: 0 }, f.atual); n.data.label = "Conferir"; f.atual.nodes.push(n);
  const novo = criarFluxoDoSubprocesso(c, f.id, "atual", n.id);
  assert.equal(novo.fluxos[1].nome, "Conferir");
  assert.equal(novo.fluxos[0].atual.nodes[0].data.fluxoRefId, novo.fluxos[1].id);
  assert.equal(c.fluxos.length, 1);
});
