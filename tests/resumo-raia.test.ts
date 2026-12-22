import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarElemento } from "../src/lib/elementos.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { rollupFases } from "../src/lib/fases.ts";
import { nosDaRaia, resumirRaia } from "../src/lib/resumoRaia.ts";
import type { Cenario, EtapaNode } from "../src/lib/tipos.ts";

const vazio: Cenario = { nodes: [], edges: [] };
const ctx = {
  cargos: [
    { id: "op", nome: "Operador", custoHora: 60 },
    { id: "sup", nome: "Supervisor", custoHora: 120 },
  ],
  sistemas: [{ id: "erp", nome: "ERP", logo: null, custoMensal: 500, custoPorUso: 1 }],
  recursos: [
    { id: "emp", nome: "Empilhadeira", tipo: "empilhadeira", quantidade: 1, horasPrevistas: 10, modoCusto: "hora" as const, custoHora: 20, custoMensal: null, horasReferencia: null, notas: "" },
  ],
  fluxos: [],
};

function ativ(x: number, y: number, extra: Partial<EtapaNode["data"]> = {}): EtapaNode {
  const a = criarElemento("etapa", { x, y }, vazio);
  a.data = { ...a.data, tempoMinutos: 30, frequenciaMensal: 10, cargoId: "op", custoHoraManual: null, sistemaIds: [], ...extra };
  return a;
}

function montar(): { cen: Cenario; raia: EtapaNode } {
  const raia = criarElemento("raia", { x: 0, y: 0 }, vazio);
  raia.style = { width: 1000, height: 600 };
  const interna = criarElemento("raia", { x: 20, y: 300 }, vazio);
  interna.style = { width: 900, height: 250 };
  const a1 = ativ(50, 50, { envolvidosIds: ["sup"], sistemaIds: ["erp"] });
  const a2 = ativ(300, 50, { recursoIds: ["emp"], sistemaIds: ["erp"] });
  const a3 = ativ(100, 350); // dentro da raia interna
  const fora = ativ(2000, 50, { cargoId: "sup" });
  return { cen: { nodes: [raia, interna, a1, a2, a3, fora], edges: [] }, raia };
}

test("resumo da raia: conta atividades (com raias internas), gente única, recursos e sistemas", () => {
  const { cen, raia } = montar();
  const r = resumirRaia(cen, raia.id, ctx);
  assert.equal(r.atividades, 3);
  assert.equal(r.raiasInternas, 1);
  assert.equal(r.gente, 2, "operador (responsável) + supervisor (envolvido)");
  assert.equal(r.recursos, 1);
  assert.equal(r.sistemas, 1);
  assert.equal(r.cicloMinutos, 90);
  assert.equal(r.horasMes, 15);
});

test("resumo da raia: custo só do responsável; sem mensalidade de sistema; equipamento informativo fora do custo direto", () => {
  const { cen, raia } = montar();
  const r = resumirRaia(cen, raia.id, ctx);
  // 3 atividades × 0,5 h × 10 × R$ 60 = 900 (o supervisor envolvido não soma).
  assert.equal(r.parcelas.gente, 900);
  // ERP: só uso R$ 1 × 10 × 2 atividades = 20 (mensalidade 500 fica no fluxo).
  assert.equal(r.parcelas.sistemas, 20);
  // Empilhadeira: 1 × 10 h × R$ 20 = 200.
  assert.equal(r.parcelas.recursos, 200);
  assert.equal(r.totalMensal, 920);
  assert.equal(r.incompletas, 0);
});

test("resumo da raia interna só pega o que está nela; id inválido devolve vazio", () => {
  const { cen } = montar();
  const interna = cen.nodes[1];
  const r = resumirRaia(cen, interna.id, ctx);
  assert.equal(r.atividades, 1);
  assert.equal(r.gente, 1);
  assert.equal(r.totalMensal, 300);
  assert.deepEqual(nosDaRaia(cen, "nao-existe"), []);
  assert.deepEqual(nosDaRaia(cen, cen.nodes[2].id), [], "atividade não é raia");
});

test("painel da raia mostra o resumo consolidado", () => {
  const src = readFileSync(new URL("../src/components/PainelEtapa.tsx", import.meta.url), "utf8");
  assert.match(src, /<ResumoDaRaia/);
  assert.match(src, /data-testid="resumo-raia"/);
});

test("resumo da raia: conta atividades por modo de execução", () => {
  const { cen, raia } = montar();
  cen.nodes[3].data.modo = "automatica";
  const r = resumirRaia(cen, raia.id, ctx);
  assert.deepEqual(r.modos, { manual: 2, hibrida: 0, sistema: 0, automatica: 1 });
});

test("mesmo sistema em várias raias: soma das raias não multiplica mensalidade; fluxo tem 1×", () => {
  const r1 = criarElemento("raia", { x: 0, y: 0 }, vazio);
  r1.style = { width: 500, height: 300 };
  const r2 = criarElemento("raia", { x: 0, y: 400 }, vazio);
  r2.style = { width: 500, height: 300 };
  const a = ativ(50, 50, { sistemaIds: ["erp"] });
  const b = ativ(50, 450, { sistemaIds: ["erp"] });
  const cen: Cenario = { nodes: [r1, r2, a, b], edges: [] };
  const x = resumirRaia(cen, r1.id, ctx);
  const y = resumirRaia(cen, r2.id, ctx);
  assert.equal(x.sistemas, 1);
  assert.equal(y.sistemas, 1);
  // cada raia: pessoas 300 + uso 10
  assert.equal(x.totalMensal, 310);
  assert.equal(y.totalMensal, 310);
  const fluxo = resumoCenario({ nodes: [a, b], edges: [] }, ctx);
  assert.equal(fluxo.sistemasMensal, 500, "mensalidade 1× no fluxo");
  assert.equal(fluxo.totalMensal, x.totalMensal + y.totalMensal + 500);
});


test("custo direto da fase coincide com cabeçalho, exclui recursos e respeita raiaId", () => {
  const { cen, raia } = montar();
  for (const n of cen.nodes.slice(2, 5)) n.raiaId = raia.id;
  // Atribuição explícita prevalece mesmo fora da geometria.
  cen.nodes[3].position.x = 2000;
  cen.nodes[5].raiaId = "outra-fase";
  const sub = criarElemento("subprocesso", { x: 50, y: 150 }, vazio);
  sub.raiaId = raia.id;
  sub.data.fluxoRefId = "filho";
  cen.nodes.push(sub);
  const contexto = { ...ctx, fluxos: [{ id: "filho", nome: "Filho", premissas: "", criadoEm: "2026-11-03", atualizadoEm: "2026-11-03", atual: { nodes: [ativ(0, 0)], edges: [] }, proposto: null }] };
  const antes = resumoCenario(cen, contexto).totalMensal;
  const r = resumirRaia(cen, raia.id, contexto);
  assert.equal(r.subprocessos, 1);
  assert.equal(r.totalMensal, 920);
  assert.equal(r.parcelas.recursos, 200);
  assert.equal(rollupFases(cen, contexto).get(raia.id)?.mensal, r.totalMensal);
  assert.equal(antes, 2520, "fluxo mantém pessoas, uso, equipamento, mensalidade e subprocesso");
  assert.equal(resumoCenario(cen, contexto).totalMensal, antes);
});
