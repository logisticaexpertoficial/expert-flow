import { test } from "node:test";
import assert from "node:assert/strict";
import { checarFluxo } from "../src/lib/checarFluxo.ts";
import { criarClienteDeModelo } from "../src/lib/modelos.ts";
import type { Aresta, Cenario, EtapaNode, ModoExecucao } from "../src/lib/tipos.ts";

const no = (id: string, type: string, data: Partial<EtapaNode["data"]> = {}): EtapaNode => ({
  id, type, position: { x: 0, y: 0 },
  data: { label: id, tempoMinutos: 10, frequenciaMensal: 20, cargoId: "c1", custoHoraManual: null, sistemaIds: [], modo: "manual" as ModoExecucao, ...data },
});
const lig = (s: string, t: string, rotulo?: string): Aresta => ({ id: `${s}-${t}`, source: s, target: t, data: rotulo ? { rotulo } : undefined });
const cli = { cargos: [{ id: "c1", nome: "A", custoHora: 50 }], fluxos: [{ id: "f2" }] } as never;

const bom = (): Cenario => ({
  nodes: [no("i", "inicio"), no("a", "etapa"), no("b", "etapa"), no("f", "fim")],
  edges: [lig("i", "a"), lig("a", "b"), lig("b", "f")],
});

test("checar: fluxo íntegro não tem problemas; vazio também não", () => {
  assert.deepEqual(checarFluxo(bom(), cli), []);
  assert.deepEqual(checarFluxo({ nodes: [], edges: [] }, cli), []);
});

test("checar: ligação para si mesma é erro e vem primeiro", () => {
  const c = bom();
  c.edges.push(lig("a", "a"));
  const p = checarFluxo(c, cli);
  assert.equal(p[0].gravidade, "erro");
  assert.equal(p[0].elementoId, "a");
});

test("checar: ligação repetida", () => {
  const c = bom();
  c.edges.push({ ...lig("a", "b"), id: "dup" });
  assert.ok(checarFluxo(c, cli).some((x) => /repetida/.test(x.texto)));
});

test("checar: elemento ligado mas fora do caminho Início→Fim é apontado; isolado não duplica o aviso antigo", () => {
  const c = bom();
  c.nodes.push(no("x", "etapa"), no("y", "etapa"));
  c.edges.push(lig("x", "y")); // ilha ligada entre si
  const p = checarFluxo(c, cli);
  assert.ok(p.some((x) => x.elementoId === "x" && /alcançada a partir do Início/.test(x.texto)));
  assert.ok(p.some((x) => x.elementoId === "y" && /não há caminho até um Fim/.test(x.texto)));
  const d = bom();
  d.nodes.push(no("z", "etapa"));
  const q = checarFluxo(d, cli).filter((x) => x.elementoId === "z");
  assert.equal(q.length, 1);
  assert.match(q[0].texto, /não está ligada a nada/);
});

test("checar: ciclo sem saída para o Fim", () => {
  const c = bom();
  c.edges = [lig("i", "a"), lig("a", "b"), lig("b", "a")];
  c.nodes = c.nodes.filter((n) => n.id !== "f");
  c.nodes.push(no("f", "fim"));
  const p = checarFluxo(c, cli);
  assert.ok(p.some((x) => x.elementoId === "a" && /não há caminho até um Fim/.test(x.texto)));
});

test("checar: início com entrada, fim com saída, subprocesso sem/ com referência inválida", () => {
  const c = bom();
  c.edges.push(lig("a", "i"), lig("f", "b"));
  c.nodes.push(no("s1", "subprocesso", { fluxoRefId: null }), no("s2", "subprocesso", { fluxoRefId: "inexistente" }), no("s3", "subprocesso", { fluxoRefId: "f2" }));
  c.edges.push(lig("b", "s1"), lig("s1", "s2"), lig("s2", "s3"), lig("s3", "f"));
  const t = checarFluxo(c, cli).map((x) => x.texto).join("\n");
  assert.match(t, /Algo chega ao Início/);
  assert.match(t, /tem saída: o Fim/);
  assert.match(t, /"s1" não aponta para nenhum fluxo/);
  assert.match(t, /"s2" aponta para um fluxo que não existe/);
  assert.doesNotMatch(t, /"s3" (não aponta|aponta para um fluxo que não)/);
});

test("checar: atividade sem nome, sem tempo (exceto automática) e sem frequência", () => {
  const c = bom();
  c.nodes = c.nodes.map((n) => (n.id === "a" ? { ...n, data: { ...n.data, label: "  ", tempoMinutos: 0 } } : n.id === "b" ? { ...n, data: { ...n.data, frequenciaMensal: 0 } } : n));
  const t = checarFluxo(c, cli).map((x) => x.texto).join("\n");
  assert.match(t, /atividade sem nome/);
  assert.match(t, /"b" não tem frequência mensal/);
  const auto = bom();
  auto.nodes = auto.nodes.map((n) => (n.id === "a" ? { ...n, data: { ...n.data, modo: "automatica" as ModoExecucao, tempoMinutos: 0, sistemaIds: ["s"] } } : n));
  assert.doesNotMatch(checarFluxo(auto, cli).map((x) => x.texto).join("\n"), /não tem tempo/);
});

test("checar: não altera o cenário e os modelos prontos não têm erro", () => {
  const c = criarClienteDeModelo("armazem");
  for (const f of c.fluxos) {
    const antes = JSON.stringify(f.atual);
    const p = checarFluxo(f.atual, c);
    assert.equal(JSON.stringify(f.atual), antes);
    assert.ok(p.every((x) => x.gravidade !== "erro"), `erro em ${f.nome}: ${p.find((x) => x.gravidade === "erro")?.texto}`);
  }
});
