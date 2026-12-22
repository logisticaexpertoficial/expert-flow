import { test } from "node:test";
import assert from "node:assert/strict";
import { classificarAtividades } from "../src/lib/coloracao.ts";
import { pendenciasRelatorio, rankingCusto, resumoCenario } from "../src/lib/custos.ts";
import { focoLente, resumoLente } from "../src/lib/lente.ts";
import { formatarBRLCompacto, tituloCurto } from "../src/lib/formato.ts";
import { deslocamentoParaVisivel } from "../src/lib/visibilidade.ts";
import { fonteDistante, fonteValorDistante, LIMIAR_DISTANTE, nivelDetalhe, ZOOM_MINIMO } from "../src/lib/lod.ts";
import { ehRolagemDeTrackpad, lerLayout } from "../src/lib/preferencias.ts";
import { FILTRO_VAZIO, filtrarLinhas, linhasTabela, ordenarLinhas, SEM_CARGO } from "../src/lib/tabela.ts";
import type { Cliente, EtapaData, EtapaNode, Fluxo } from "../src/lib/tipos.ts";

// F1: ranking com subprocessos, relatório com situação de custo, tabela, lente, coloração, LOD e layout.

function no(id: string, d: Partial<EtapaData>, type = "etapa"): EtapaNode {
  return {
    id,
    type,
    position: { x: 0, y: 0 },
    data: { label: id, tempoMinutos: 0, frequenciaMensal: 0, cargoId: null, custoHoraManual: null, sistemaIds: [], modo: "manual", ...d },
  };
}

function fluxo(id: string, atual: EtapaNode[], proposto: EtapaNode[] | null = null): Fluxo {
  return {
    id,
    nome: `[TESTE] ${id}`,
    atual: { nodes: atual, edges: [] },
    proposto: proposto ? { nodes: proposto, edges: [] } : null,
    premissas: "",
    criadoEm: "",
    atualizadoEm: "",
  };
}

function cliente(fluxos: Fluxo[]): Cliente {
  return {
    id: "c",
    nome: "[TESTE] Cliente",
    cargos: [
      { id: "op", nome: "[TESTE] Operador", custoHora: 60 },
      { id: "an", nome: "[TESTE] Analista", custoHora: 120 },
    ],
    sistemas: [{ id: "erp", nome: "[TESTE] ERP", logo: null, custoMensal: 500, custoPorUso: null }],
    recursos: [],
    fluxos,
    criadoEm: "",
    atualizadoEm: "",
  };
}

const ok = (id: string, min: number, freq: number, cargoId = "op", extra: Partial<EtapaData> = {}) =>
  no(id, { tempoMinutos: min, frequenciaMensal: freq, cargoId, ...extra });

test("rankingCusto: inclui o rollup de cada subprocesso, ordenado com as atividades", () => {
  const filho = fluxo("filho", [ok("f1", 60, 10), no("f2", { tempoMinutos: 10 })], null);
  filho.atual.nodes[0].data.sistemaIds = ["erp"];
  const pai = fluxo("pai", [ok("a", 60, 20), ok("b", 10, 3), no("sp", { fluxoRefId: "filho", label: "Sub" }, "subprocesso")]);
  const c = cliente([pai, filho]);
  const r = resumoCenario(pai.atual, c);
  const ranking = rankingCusto(r);
  assert.deepEqual(ranking.map((i) => i.id), ["a", "sp", "b"]);
  const sub = ranking[1];
  assert.equal(sub.tipo, "subprocesso");
  if (sub.tipo === "subprocesso") {
    assert.equal(sub.fluxoId, "filho");
    assert.equal(sub.mensal, 600 + 500); // pessoas + mensalidade do ERP do subprocesso
    assert.equal(sub.incompletas, 1);
  }
  assert.equal(ranking[0].tipo === "atividade" && ranking[0].situacao.estado, "completo");
});

test("rankingCusto: subprocesso sem fluxo válido não entra; empates mantêm a ordem do desenho", () => {
  const pai = fluxo("pai", [ok("x", 10, 6), ok("y", 10, 6), no("sp", { fluxoRefId: "sumiu" }, "subprocesso")]);
  const r = resumoCenario(pai.atual, cliente([pai]));
  assert.deepEqual(rankingCusto(r).map((i) => i.id), ["x", "y"]);
});

test("pendenciasRelatorio: lista incompletas de Atual e Proposto com o que falta (nada de R$ 0 silencioso)", () => {
  const f = fluxo("f", [ok("a", 10, 10), no("semCargo", { tempoMinutos: 10, frequenciaMensal: 5 })], [no("vazia", {})]);
  const c = cliente([f]);
  const p = pendenciasRelatorio(resumoCenario(f.atual, c), resumoCenario(f.proposto!, c));
  assert.deepEqual(p, [
    { cenario: "atual", nome: "semCargo", texto: "Falta custo/hora" },
    { cenario: "proposto", nome: "vazia", texto: "Sem dados de custo" },
  ]);
  assert.deepEqual(pendenciasRelatorio(resumoCenario(fluxo("g", [ok("a", 1, 1)]).atual, c), null), []);
});

test("linhasTabela: colunas e gap Atual × Proposto por id", () => {
  const f = fluxo(
    "f",
    [ok("a", 60, 10), ok("b", 30, 10, "an", { sistemaIds: ["erp"] }), ok("sai", 10, 6)],
    [ok("a", 30, 10), ok("b", 30, 10, "an", { sistemaIds: ["erp"] }), ok("nova", 10, 6)],
  );
  const c = cliente([f]);
  const atual = linhasTabela(f, "atual", c);
  assert.deepEqual(atual.map((l) => [l.id, l.statusGap, l.gap]), [["a", "alterada", 300], ["b", "igual", 0], ["sai", "removida", 60]]);
  assert.equal(atual[1].sistemas, "[TESTE] ERP");
  assert.equal(atual[1].horasMes, 5);
  const proposto = linhasTabela(f, "proposto", c);
  assert.deepEqual(proposto.map((l) => [l.id, l.statusGap]), [["a", "alterada"], ["b", "igual"], ["nova", "nova"]]);
  assert.equal(linhasTabela(fluxo("s", [ok("a", 1, 1)]), "atual", c)[0].gap, null);
});

test("filtrarLinhas: modo, cargo (inclui sem cargo), texto sem acento, só gap, só incompletas", () => {
  const f = fluxo(
    "f",
    [ok("Conferência", 60, 10), ok("Lançar", 30, 10, "an", { modo: "hibrida" }), no("Sem cargo", { tempoMinutos: 5, frequenciaMensal: 5 })],
    [ok("Conferência", 30, 10), ok("Lançar", 30, 10, "an", { modo: "hibrida" }), no("Sem cargo", { tempoMinutos: 5, frequenciaMensal: 5 })],
  );
  const linhas = linhasTabela(f, "atual", cliente([f]));
  const ids = (x: typeof linhas) => x.map((l) => l.id);
  assert.deepEqual(ids(filtrarLinhas(linhas, FILTRO_VAZIO)), ["Conferência", "Lançar", "Sem cargo"]);
  assert.deepEqual(ids(filtrarLinhas(linhas, { ...FILTRO_VAZIO, modo: "hibrida" })), ["Lançar"]);
  assert.deepEqual(ids(filtrarLinhas(linhas, { ...FILTRO_VAZIO, cargoId: "op" })), ["Conferência"]);
  assert.deepEqual(ids(filtrarLinhas(linhas, { ...FILTRO_VAZIO, cargoId: SEM_CARGO })), ["Sem cargo"]);
  assert.deepEqual(ids(filtrarLinhas(linhas, { ...FILTRO_VAZIO, texto: "conferencia" })), ["Conferência"]);
  assert.deepEqual(ids(filtrarLinhas(linhas, { ...FILTRO_VAZIO, texto: "analista" })), ["Lançar"]);
  assert.deepEqual(ids(filtrarLinhas(linhas, { ...FILTRO_VAZIO, soGap: true })), ["Conferência"]);
  assert.deepEqual(ids(filtrarLinhas(linhas, { ...FILTRO_VAZIO, soIncompletas: true })), ["Sem cargo"]);
});

test("ordenarLinhas: por R$/mês, horas e nome, nas duas direções, estável", () => {
  const f = fluxo("f", [ok("b", 10, 10), ok("a", 60, 10), ok("c", 10, 10)]);
  const linhas = linhasTabela(f, "atual", cliente([f]));
  assert.deepEqual(ordenarLinhas(linhas, "mensal", "desc").map((l) => l.id), ["a", "b", "c"]);
  assert.deepEqual(ordenarLinhas(linhas, "mensal", "asc").map((l) => l.id), ["b", "c", "a"]);
  assert.deepEqual(ordenarLinhas(linhas, "nome", "asc").map((l) => l.id), ["a", "b", "c"]);
  assert.deepEqual(ordenarLinhas(linhas, "horas", "desc").map((l) => l.id), ["a", "b", "c"]);
});

test("lente de cargo: destaca atividades e raias do cargo, esmaece o resto; sem cargo = normal", () => {
  const a = ok("a", 60, 10);
  const b = ok("b", 60, 10, "an");
  const raiaOp = no("r1", { raiaTipo: "cargo", raiaRefId: "op" }, "raia");
  const raiaArea = no("r2", { raiaTipo: "area" }, "raia");
  const inicio = no("i", {}, "inicio");
  assert.equal(focoLente(a, null), "normal");
  assert.equal(focoLente(raiaArea, null), "normal");
  assert.equal(focoLente(a, "op"), "destaque");
  assert.equal(focoLente(b, "op"), "esmaecido");
  assert.equal(focoLente(raiaOp, "op"), "destaque");
  assert.equal(focoLente(raiaArea, "op"), "esmaecido");
  assert.equal(focoLente(inicio, "op"), "esmaecido");
  const f = fluxo("f", [a, b, ok("c", 30, 10)]);
  assert.deepEqual(resumoLente(f.atual, "op", cliente([f])), { atividades: 2, mensal: 900, horasMes: 15, emSubprocessos: 0, incompletas: 0 });
});

test("classificarAtividades: Atual/Proposto/alterada/igual, rascunho e oportunidade", () => {
  const f = fluxo(
    "f",
    [ok("cara", 60, 100), ok("igual", 1, 1, "op", { modo: "sistema" }), ok("sai", 1, 1, "op", { modo: "sistema" }), no("rasc", { tempoMinutos: 5 })],
    [ok("cara", 30, 100), ok("igual", 1, 1, "op", { modo: "sistema" }), ok("nova", 1, 1, "op", { modo: "sistema" })],
  );
  const c = cliente([f]);
  const atual = classificarAtividades(f, "atual", c);
  assert.deepEqual(atual.get("cara"), { presenca: "alterada", rascunho: false, oportunidade: true });
  assert.equal(atual.get("igual")?.presenca, "igual");
  assert.equal(atual.get("sai")?.presenca, "so-atual");
  assert.equal(atual.get("rasc")?.rascunho, true);
  assert.equal(atual.get("rasc")?.oportunidade, false);
  assert.equal(classificarAtividades(f, "proposto", c).get("nova")?.presenca, "so-proposto");
  const sem = classificarAtividades(fluxo("s", [ok("x", 1, 1)]), "atual", c);
  assert.equal(sem.get("x")?.presenca, null);
});

test("nivelDetalhe: card completo de perto, resumo de longe", () => {
  assert.equal(nivelDetalhe(1), "completo");
  assert.equal(nivelDetalhe(LIMIAR_DISTANTE), "completo");
  assert.equal(nivelDetalhe(LIMIAR_DISTANTE - 0.01), "distante");
  assert.equal(nivelDetalhe(0.15), "distante");
});

test("fonteDistante: compensa o zoom (título e valor ≥ 9 px na tela no zoom mínimo) com teto", () => {
  assert.equal(fonteDistante(0.55), 27);
  assert.equal(fonteDistante(0.4), 38);
  assert.equal(fonteDistante(ZOOM_MINIMO), 40);
  assert.ok(fonteDistante(ZOOM_MINIMO) * ZOOM_MINIMO >= 9);
  assert.ok(fonteValorDistante(fonteDistante(ZOOM_MINIMO)) * ZOOM_MINIMO >= 9);
  assert.equal(fonteDistante(1), 22);
  assert.equal(fonteDistante(Number.NaN), 22);
});

test("card alto junto à lateral se afasta apenas o suficiente para aparecer inteiro", () => {
  const area = { left: 0, top: 0, right: 1120, bottom: 800 };
  const card = { left: 1040, top: 530, right: 1248, bottom: 782 };
  const { x, y } = deslocamentoParaVisivel(card, area);
  assert.deepEqual({ x, y }, { x: -152, y: -6 });
  assert.deepEqual(
    deslocamentoParaVisivel(
      { left: card.left + x, top: card.top + y, right: card.right + x, bottom: card.bottom + y },
      area,
    ),
    { x: 0, y: 0 },
  );
});

test("deslocamentoParaVisivel: só o necessário; zero quando já visível", () => {
  const area = { left: 0, top: 0, right: 1000, bottom: 800 };
  assert.deepEqual(deslocamentoParaVisivel({ left: 100, top: 100, right: 300, bottom: 200 }, area, 24), { x: 0, y: 0 });
  // Sob o painel à direita: puxa para a esquerda só até a folga.
  assert.deepEqual(deslocamentoParaVisivel({ left: 900, top: 100, right: 1100, bottom: 200 }, area, 24), { x: -124, y: 0 });
  // Fora pela esquerda e por baixo.
  assert.deepEqual(deslocamentoParaVisivel({ left: -50, top: 750, right: 150, bottom: 850 }, area, 24), { x: 74, y: -74 });
  // Maior que a área: alinha o início.
  assert.deepEqual(deslocamentoParaVisivel({ left: 300, top: 10, right: 1400, bottom: 100 }, area, 24), { x: -276, y: 14 });
});

test("tituloCurto: remove prefixos entre colchetes, nunca deixa vazio", () => {
  assert.equal(tituloCurto("[TESTE] Receber guias"), "Receber guias");
  assert.equal(tituloCurto("[MODELO] 9. Ciclo do pedido"), "9. Ciclo do pedido");
  assert.equal(tituloCurto("[A] [B]  Nome"), "Nome");
  assert.equal(tituloCurto("Sem prefixo [no meio]"), "Sem prefixo [no meio]");
  assert.equal(tituloCurto("[TESTE]"), "[TESTE]");
});

test("formatarBRLCompacto: valores curtos legíveis de longe", () => {
  assert.equal(formatarBRLCompacto(600), "R$\u00a0600");
  assert.equal(formatarBRLCompacto(2333.33), "R$\u00a02.333");
  assert.equal(formatarBRLCompacto(8000), "R$\u00a08.000");
  assert.equal(formatarBRLCompacto(13333.33), "R$\u00a013,3\u00a0mil");
  assert.equal(formatarBRLCompacto(1_250_000), "R$\u00a01,3\u00a0mi");
  assert.equal(formatarBRLCompacto(-1500), "−R$\u00a01.500");
  assert.equal(formatarBRLCompacto(Number.NaN), "R$\u00a00");
});

test("lerLayout: padrão recolhido; lê preferência salva; ignora lixo", () => {
  assert.deepEqual(lerLayout(null), { nav: false, painel: false });
  assert.deepEqual(lerLayout('{"nav":true,"painel":false}'), { nav: true, painel: false });
  assert.deepEqual(lerLayout("{quebrado"), { nav: false, painel: false });
});

test("ehRolagemDeTrackpad: dois dedos movem; roda do mouse e pinça dão zoom", () => {
  assert.equal(ehRolagemDeTrackpad({ deltaMode: 0, deltaX: 0, deltaY: 100, ctrlKey: false }), false);
  assert.equal(ehRolagemDeTrackpad({ deltaMode: 0, deltaX: 0, deltaY: -120, ctrlKey: false }), false);
  assert.equal(ehRolagemDeTrackpad({ deltaMode: 1, deltaX: 0, deltaY: 3, ctrlKey: false }), false);
  assert.equal(ehRolagemDeTrackpad({ deltaMode: 0, deltaX: 0, deltaY: 4.5, ctrlKey: true }), false);
  assert.equal(ehRolagemDeTrackpad({ deltaMode: 0, deltaX: 12, deltaY: 30, ctrlKey: false }), true);
  assert.equal(ehRolagemDeTrackpad({ deltaMode: 0, deltaX: 0, deltaY: 7.25, ctrlKey: false }), true);
  assert.equal(ehRolagemDeTrackpad({ deltaMode: 0, deltaX: 0, deltaY: 20, ctrlKey: false }), true);
});
