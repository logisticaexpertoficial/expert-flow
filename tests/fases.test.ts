// A1 — Raia → Fase na interface (nó interno continua type "raia").
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expandirPtBR } from "./fontePtBR.ts";
import { criarElemento, INFO_ELEMENTO } from "../src/lib/elementos.ts";
import { custoEtapa } from "../src/lib/custos.ts";
import { ALTURA_FASE_RECOLHIDA, deltaFases, nomeNovaFase, ocultosPorFasesRecolhidas, rollupFases } from "../src/lib/fases.ts";
import { chaveFase, lerRecolhidas, recolhidasDoFluxo } from "../src/lib/fasesRecolhidas.ts";
import type { Cenario, EtapaNode } from "../src/lib/tipos.ts";

const vazio: Cenario = { nodes: [], edges: [] };
const ctx = {
  cargos: [{ id: "op", nome: "Operador", custoHora: 60 }],
  sistemas: [{ id: "erp", nome: "ERP", logo: null, custoMensal: 500, custoPorUso: 1 }],
  recursos: [],
  fluxos: [],
};

function ativ(x: number, y: number, raiaId: string | null, extra: Partial<EtapaNode["data"]> = {}): EtapaNode {
  const a = criarElemento("etapa", { x, y }, vazio);
  a.data = { ...a.data, tempoMinutos: 30, frequenciaMensal: 10, cargoId: "op", custoHoraManual: null, sistemaIds: [], ...extra };
  a.raiaId = raiaId;
  return a;
}
function fase(x: number, y: number, w: number, h: number): EtapaNode {
  const f = criarElemento("raia", { x, y }, vazio);
  f.style = { width: w, height: h };
  return f;
}

test("rótulo e nome padrão: Fase / Nova fase, Nova fase 2… (type interno segue raia)", () => {
  assert.equal(INFO_ELEMENTO.raia.rotulo, "Fase");
  assert.equal(nomeNovaFase(0), "Nova fase");
  assert.equal(nomeNovaFase(1), "Nova fase 2");
  const f1 = criarElemento("raia", { x: 0, y: 0 }, vazio);
  assert.equal(f1.type, "raia");
  assert.equal(f1.data.label, "Nova fase");
  const f2 = criarElemento("raia", { x: 0, y: 0 }, { nodes: [f1], edges: [] });
  assert.equal(f2.data.label, "Nova fase 2");
});

test("cabeçalho da fase: soma do custo direto dos cards (mesmo custoEtapa), ciclo e contagem", () => {
  const f = fase(0, 0, 1000, 400);
  const a1 = ativ(50, 50, f.id, { sistemaIds: ["erp"] });
  const a2 = ativ(300, 50, f.id, { tempoMinutos: 45 });
  const fora = ativ(2000, 50, null);
  const cen: Cenario = { nodes: [f, a1, a2, fora], edges: [] };
  const r = rollupFases(cen, ctx).get(f.id)!;
  assert.equal(r.mensal, custoEtapa(a1, ctx).mensal + custoEtapa(a2, ctx).mensal);
  assert.equal(r.cicloMinutos, 75);
  assert.equal(r.atividades, 2);
  assert.equal(r.incompletas, 0);
  assert.equal(rollupFases(cen, ctx).size, 1, "atividade fora de fase não entra");
});

test("delta por fase: Proposto − Atual pelo id; fase nova no Proposto fica sem delta", () => {
  const f = fase(0, 0, 1000, 400);
  const atual: Cenario = { nodes: [f, ativ(50, 50, f.id), ativ(300, 50, f.id)], edges: [] };
  const nova = fase(0, 600, 500, 200);
  const proposto: Cenario = { nodes: [f, ativ(50, 50, f.id), nova], edges: [] };
  const d = deltaFases(atual, proposto, ctx);
  const umCard = custoEtapa(atual.nodes[1], ctx).mensal;
  assert.ok(umCard > 0);
  assert.equal(d.get(f.id), -umCard);
  assert.equal(d.has(nova.id), false);
});

test("recolher fase: oculta o que está dentro (centro), nunca o selecionado; nada com conjunto vazio", () => {
  const f = fase(0, 0, 1000, 400);
  const dentro = ativ(50, 50, f.id);
  const sel = ativ(300, 50, f.id);
  sel.selected = true;
  const fora = ativ(2000, 50, null);
  const cen: Cenario = { nodes: [f, dentro, sel, fora], edges: [] };
  assert.equal(ocultosPorFasesRecolhidas(cen, new Set()).size, 0);
  const o = ocultosPorFasesRecolhidas(cen, new Set([f.id]));
  assert.deepEqual([...o], [dentro.id]);
  assert.ok(ALTURA_FASE_RECOLHIDA >= 40);
});

test("preferência de fases recolhidas: leitura tolerante do localStorage", () => {
  assert.deepEqual([...lerRecolhidas(null)], []);
  assert.deepEqual([...lerRecolhidas("lixo{")], []);
  assert.deepEqual([...lerRecolhidas('["a",1,"b"]')], ["a", "b"]);
  // Por fluxo: o mesmo id de fase ("raia-1") em outro fluxo não fica recolhido junto.
  const salvas = new Set([chaveFase("f1", "raia-1"), chaveFase("f2", "raia-2")]);
  assert.deepEqual([...recolhidasDoFluxo(salvas, "f1")], ["raia-1"]);
  assert.deepEqual([...recolhidasDoFluxo(salvas, "f3")], []);
  assert.deepEqual([...recolhidasDoFluxo(salvas, null)], []);
});

test("interface: nenhum 'Raia' visível; ⓘ Raia (swimlane) só no painel; Tipo/Vínculo em Avançado", () => {
  const painel = expandirPtBR(readFileSync("src/components/PainelEtapa.tsx", "utf8"));
  const no = expandirPtBR(readFileSync("src/components/NoElemento.tsx", "utf8"));
  const pal = expandirPtBR(readFileSync("src/components/FerramentasCanvas.tsx", "utf8"));
  assert.match(painel, /title="Raia \(swimlane\)"/);
  assert.match(painel, /data-testid="avancado-fase"/);
  assert.match(painel, /aria-label="Tipo da fase"/);
  assert.match(painel, /aria-label="Vínculo da fase"/);
  assert.doesNotMatch(painel, /Tipo de raia|Vínculo da raia|desta raia|"Resumo da raia"/);
  assert.match(no, /data-testid="recolher-fase"/);
  assert.match(no, /custo direto/);
  // Bloco 1 — rótulo visível (perto e de longe), tooltip com a regra (pessoas + uso; recursos 1× no fluxo) e fase vazia.
  assert.match(no, /data-testid="rotulo-custo-raia"/);
  assert.match(no, /pessoas \+ uso de sistemas/);
  assert.match(no, /contam 1× no fluxo/);
  assert.match(no, /data-testid="fase-vazia"/);
  assert.match(no, /data-testid="ciclo-raia"/);
  assert.match(no, /data-testid="delta-raia"/);
  assert.doesNotMatch(pal, /Desenhar raia|Raia e rascunho/);
});
