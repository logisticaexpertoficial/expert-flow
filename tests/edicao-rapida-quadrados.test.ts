import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { alternarEixoRapido, legendaQuadrado, ROTULO_QUADRADO_MODO, ORDEM_EIXOS_RAPIDOS, ORDEM_QUADRADOS_RAPIDOS, quadradosRapidos } from "../src/lib/edicaoRapida.ts";

// v0.5.12 — Edição rápida com 4 quadrados (Gente | Recursos | Sistemas | Modo).

const cliente = {
  cargos: [
    { id: "a", nome: "Analista", custoHora: 80 },
    { id: "g", nome: "Gerente", custoHora: 150 },
  ],
  recursos: [{ id: "r1", nome: "Empilhadeira" }, { id: "r2", nome: "Coletor" }],
  sistemas: [{ id: "s1", nome: "ERP" }, { id: "s2", nome: "WMS" }, { id: "s3", nome: "Robô" }],
} as never;

test("ordem fixa dos quadrados: Gente, Recursos, Sistemas, Modo", () => {
  assert.deepEqual([...ORDEM_EIXOS_RAPIDOS], ["gente", "recursos", "sistemas"]);
  assert.deepEqual([...ORDEM_QUADRADOS_RAPIDOS], ["gente", "recursos", "sistemas", "modo"]);
  const q = quadradosRapidos({ cargoId: null, sistemaIds: [] }, cliente);
  assert.deepEqual(q.map((x) => x.id), ["gente", "recursos", "sistemas"]);
  assert.deepEqual(q.map((x) => x.n), [0, 0, 0]);
  assert.deepEqual(q.map((x) => x.cadastrados), [2, 2, 3]);
});

test("contagens iguais à Composição: responsável + envolvidos, sem órfãos nem repetição", () => {
  const q = quadradosRapidos(
    { cargoId: "a", envolvidosIds: ["a", "g", "sumiu"], recursoIds: ["r2", "x"], sistemaIds: ["s1", "s3", "s1"] },
    cliente,
  );
  assert.deepEqual(q[0], { id: "gente", n: 2, nomes: ["Analista", "Gerente"], cadastrados: 2 });
  assert.deepEqual(q[1].nomes, ["Coletor"]);
  assert.deepEqual(q[2].nomes, ["ERP", "Robô"]);
  assert.equal(q[2].n, 2);
});

test("cargo inexistente não conta no quadrado Gente", () => {
  assert.equal(quadradosRapidos({ cargoId: "sumiu", sistemaIds: [] }, cliente)[0].n, 0);
});

test("clique no quadrado seleciona o eixo; 2º clique no mesmo fecha; outro troca", () => {
  assert.equal(alternarEixoRapido(null, "recursos"), "recursos");
  assert.equal(alternarEixoRapido("recursos", "recursos"), null);
  assert.equal(alternarEixoRapido("recursos", "sistemas"), "sistemas");
  assert.equal(alternarEixoRapido("sistemas", "modo"), "modo");
  assert.equal(alternarEixoRapido("modo", "modo"), null);
});

test("v0.5.13: legenda do quadrado é sempre o nome do eixo (nunca o 1º vínculo)", () => {
  assert.equal(legendaQuadrado({ id: "gente" }), "Gente");
  assert.equal(legendaQuadrado({ id: "recursos" }), "Recursos");
  assert.equal(legendaQuadrado({ id: "sistemas" }), "Sistemas");
  const cli = {
    cargos: [{ id: "c1", nome: "[TESTE] Analista", custoHora: 80 }],
    recursos: [{ id: "r1", nome: "[TESTE] Impressora" }],
    sistemas: [{ id: "s1", nome: "[TESTE] ERP" }, { id: "s2", nome: "WMS" }],
  } as never;
  const qs = quadradosRapidos({ cargoId: "c1", envolvidosIds: [], recursoIds: ["r1"], sistemaIds: ["s1", "s2"] }, cli);
  assert.deepEqual(qs.map((q) => legendaQuadrado(q)), ["Gente", "Recursos", "Sistemas"]);
});

test("v0.5.13: 4º quadrado rotulado \"Modo\"; modo por extenso só no picker; Composição sem nomes nos quadrados", () => {
  assert.equal(ROTULO_QUADRADO_MODO, "Modo");
  const src = readFileSync(new URL("../src/components/EdicaoRapida.tsx", import.meta.url), "utf8");
  assert.ok(src.includes("{ROTULO_QUADRADO_MODO}</span>"), "face do quadrado usa o rótulo fixo");
  assert.ok(!src.includes('truncate text-[10px]">{INFO_MODO'), "face não mostra o nome do modo");
  const comp = readFileSync(new URL("../src/components/ComposicaoCaixa.tsx", import.meta.url), "utf8");
  // B3: a Composição não tem mais quadrados/contadores no topo nem selo de complexidade.
  assert.ok(!comp.includes("chip-${c.id}") && !comp.includes("NOME_EIXO"), "Composição sem quadrados de contagem");
});

test("edição rápida: modo vira o 4º quadrado (picker com os 4 modos), sem selects; painel longo mantém o modo", () => {
  const src = readFileSync(new URL("../src/components/EdicaoRapida.tsx", import.meta.url), "utf8");
  assert.ok(src.includes("quadrado-rapido-modo") && src.includes("picker-rapido-modo"), "quadrado + picker de modo");
  assert.ok(src.includes("ORDEM_MODOS"), "picker lista os 4 modos");
  assert.ok(!src.includes("<select"), "sem selects longos");
  assert.ok(!/<input[^>]*custoHora/.test(src), "R$/h não é editável na edição rápida");
  const compPainel = readFileSync(new URL("../src/components/ComposicaoCaixa.tsx", import.meta.url), "utf8");
  assert.ok(compPainel.includes("Modo de execução") && compPainel.includes("ORDEM_MODOS"), "painel longo mantém o modo");
});
