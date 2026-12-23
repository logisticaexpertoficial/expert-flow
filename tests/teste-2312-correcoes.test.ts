import { test } from "node:test";
import assert from "node:assert/strict";
import { checarFluxo } from "../src/lib/checarFluxo.ts";
import { avisosDoCenario } from "../src/lib/avisos.ts";
import { layoutTituloAtividade } from "../src/lib/desenho.ts";
import { dimensoesValidas, viewportValido, deslocamentoParaLiberar } from "../src/lib/visibilidade.ts";
import { HORAS_FTE_MES, resumoExecutivo } from "../src/lib/relatorio.ts";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { INFO_TIPO_ATIVIDADE } from "../src/lib/tipoAtividade.ts";
import { INFO_MODO } from "../src/lib/modos.ts";
import type { Aresta, Cenario, EtapaNode, ModoExecucao, Recurso } from "../src/lib/tipos.ts";

// Correções do teste de 23/12 (relatório "Teste do Expert Flow v0.10.1 — matriz por função").

const no = (id: string, type: string, data: Partial<EtapaNode["data"]> = {}): EtapaNode => ({
  id, type, position: { x: 0, y: 0 },
  data: { label: id, tempoMinutos: 10, frequenciaMensal: 20, cargoId: "c1", custoHoraManual: null, sistemaIds: [], modo: "manual" as ModoExecucao, ...data },
});
const lig = (s: string, t: string): Aresta => ({ id: `${s}-${t}`, source: s, target: t });
const cli = { cargos: [{ id: "c1", nome: "A", custoHora: 50 }], fluxos: [] } as never;

test("F17: uma ligação faltando vira uma linha por causa raiz, não uma por elemento", () => {
  // Início → a → b ; c → d → e → Fim (a ligação b → c foi perdida).
  const c: Cenario = {
    nodes: ["a", "b", "c", "d", "e"].map((id) => no(id, "etapa")).concat(no("i", "inicio"), no("f", "fim")),
    edges: [lig("i", "a"), lig("a", "b"), lig("c", "d"), lig("d", "e"), lig("e", "f")],
  };
  const p = checarFluxo(c, cli);
  const semInicio = p.filter((x) => /alcançada a partir do Início/.test(x.texto));
  const semFim = p.filter((x) => /caminho até um Fim/.test(x.texto));
  assert.equal(semInicio.length, 1);
  assert.equal(semInicio[0].elementoId, "c");
  assert.match(semInicio[0].texto, /os 3 elementos seguintes/);
  assert.equal(semFim.length, 1);
  assert.equal(semFim[0].elementoId, "b");
  assert.match(semFim[0].texto, /dos 2 elementos anteriores/);
});

test("F14: modo vindo de sugestão do app não cria aviso de sistema faltando; mudança manual cria", () => {
  const sugerida = no("a", "etapa", {
    modo: "sistema",
    sugestaoAplicada: { id: "s1", titulo: "Automatizar", antes: { tempoMinutos: 10, modo: "manual" }, depois: { tempoMinutos: 5, modo: "sistema" } },
  });
  const manual = no("b", "etapa", { modo: "sistema" });
  const avisos = avisosDoCenario({ nodes: [sugerida, manual], edges: [lig("a", "b")] }, cli).map((a) => a.elementoId);
  assert.ok(!avisos.includes("a"));
  assert.ok(avisos.includes("b"));
});

test("F11/F21: títulos do desenho só quebram entre palavras", () => {
  const casos: [string, number][] = [["Início", 56], ["Há divergência?", 104 * 0.8], ["Empilhadeira", 104 * 0.8], ["Carga na doca", 56]];
  for (const [titulo, largura] of casos) {
    const { linhas, fonte } = layoutTituloAtividade(titulo, largura);
    for (const linha of linhas) for (const palavra of linha.split(" ")) assert.ok(titulo.split(" ").includes(palavra), `${titulo}: "${palavra}"`);
    assert.ok(fonte >= 9);
  }
});

test("F27: o card de custo não cobre cards — desloca a visão o mínimo, ou devolve null se não couber", () => {
  const area = { left: 0, top: 0, right: 1000, bottom: 600 };
  const card = { left: 760, top: 60, right: 980, bottom: 260 };
  const nos = [{ left: 300, top: 100, right: 500, bottom: 180 }, { left: 700, top: 100, right: 900, bottom: 180 }];
  // Para a esquerda basta 156 px (o card começa em 760, com 16 px de folga).
  assert.deepEqual(deslocamentoParaLiberar(nos, [card], area), { x: -156, y: 0 });
  // Sem espaço à esquerda, desce o desenho para baixo do card.
  const colado = [{ left: 100, top: 100, right: 300, bottom: 180 }, nos[1]];
  assert.deepEqual(deslocamentoParaLiberar(colado, [card], area), { x: 0, y: 176 });
  assert.deepEqual(deslocamentoParaLiberar([nos[0]], [card], area), { x: 0, y: 0 });
  const largo = [{ left: 20, top: 100, right: 300, bottom: 580 }, { left: 700, top: 100, right: 990, bottom: 580 }];
  assert.equal(deslocamentoParaLiberar(largo, [card], area), null);
});

test("F13: pessoas em tempo integral usam a mesma base de horas do custo/hora (220 h)", () => {
  assert.equal(HORAS_FTE_MES, 220);
});

test("F07: o tipo da atividade não usa mais a mesma palavra do modo de execução", () => {
  const modos = new Set(Object.values(INFO_MODO).map((m) => m.rotulo));
  assert.ok(!modos.has(INFO_TIPO_ATIVIDADE.sistema.rotulo));
});

test("F21: relatório lista avisos abertos e equipamento sem vínculo", () => {
  const cliente = criarCliente("Teste");
  cliente.cargos = [{ id: "c1", nome: "A", custoHora: 50 }] as never;
  const recurso = {
    id: "r1", nome: "Empilhadeira", tipo: "empilhadeira", quantidade: 3, horasPrevistas: 400, modoCusto: "hora",
    custoHora: 12.5, custoMensal: null, horasReferencia: null, notas: "",
  } as unknown as Recurso;
  cliente.recursos = [recurso];
  const fluxo = criarFluxo("F");
  fluxo.atual = { nodes: [no("i", "inicio"), no("a", "etapa"), no("f", "fim")], edges: [lig("i", "a")] };
  cliente.fluxos = [fluxo];
  const r = resumoExecutivo(fluxo, cliente);
  assert.ok(r.avisosAbertos.some((a) => a.cenario === "atual" && /Fim/.test(a.texto)));
  assert.deepEqual(r.equipamentosSemVinculo, [{ nome: "Empilhadeira", mensal: 15000 }]);
});

test("canvas só aceita coordenadas finitas, zoom positivo e dimensões prontas", () => {
  const vista = { x: -20, y: 0, zoom: 0.7 };
  const tela = { width: 1280, height: 800 };
  assert.ok(viewportValido(vista) && dimensoesValidas(tela));
  for (const valor of [NaN, Infinity, -Infinity]) {
    for (const campo of Object.keys(vista)) assert.equal(viewportValido({ ...vista, [campo]: valor }), false);
    for (const campo of Object.keys(tela)) assert.equal(dimensoesValidas({ ...tela, [campo]: valor }), false);
  }
  assert.equal(viewportValido({ ...vista, zoom: 0 }), false);
  assert.equal(dimensoesValidas({ ...tela, width: 0 }), false);
});
