import { test } from "node:test";
import assert from "node:assert/strict";
import { custoEtapa, resumoCenario, situacaoCusto } from "../src/lib/custos.ts";
import { rotuloConector } from "../src/lib/elementos.ts";
import { formatarDuracao } from "../src/lib/formato.ts";
import type { Cargo, EtapaData, EtapaNode } from "../src/lib/tipos.ts";

// F0 nota 10: badge do card, estado "custo incompleto", ranking e rótulos SIM/NÃO.

const cargos: Cargo[] = [{ id: "op", nome: "[TESTE] Operador", custoHora: 60 }];
const ctx = { cargos, sistemas: [] };

function etapa(id: string, d: Partial<EtapaData>): EtapaNode {
  return {
    id,
    type: "etapa",
    position: { x: 0, y: 0 },
    data: { label: id, tempoMinutos: 0, frequenciaMensal: 0, cargoId: null, custoHoraManual: null, sistemaIds: [], modo: "manual", ...d },
  };
}
const sit = (d: Partial<EtapaData>) => situacaoCusto(custoEtapa(etapa("x", d), ctx));

test("formatarDuracao: minutos e horas em PT-BR", () => {
  assert.equal(formatarDuracao(30), "30 min");
  assert.equal(formatarDuracao(6.5), "6,5 min");
  assert.equal(formatarDuracao(60), "1 h");
  assert.equal(formatarDuracao(90), "1 h 30 min");
  assert.equal(formatarDuracao(0), "0 min");
  assert.equal(formatarDuracao(Number.NaN), "0 min");
});

test("situacaoCusto: completo quando tempo, frequência e custo/hora existem", () => {
  assert.deepEqual(sit({ tempoMinutos: 30, frequenciaMensal: 10, cargoId: "op" }), { estado: "completo", faltando: [], texto: "" });
});

test("situacaoCusto: tempo e frequência sem cargo → incompleto (não R$ 0 silencioso)", () => {
  const s = sit({ tempoMinutos: 30, frequenciaMensal: 10 });
  assert.equal(s.estado, "incompleto");
  assert.deepEqual(s.faltando, ["custo-hora"]);
  assert.equal(s.texto, "Falta custo/hora");
});

test("situacaoCusto: custo/hora manual zerado também é incompleto", () => {
  assert.equal(sit({ tempoMinutos: 30, frequenciaMensal: 10, custoHoraManual: 0 }).estado, "incompleto");
});

test("situacaoCusto: cargo sem tempo/frequência (vice-versa) → incompleto", () => {
  const s = sit({ cargoId: "op" });
  assert.equal(s.estado, "incompleto");
  assert.deepEqual(s.faltando, ["tempo", "frequencia"]);
  assert.equal(s.texto, "Falta tempo e frequência");
});

test("situacaoCusto: nada preenchido → vazio", () => {
  const s = sit({});
  assert.equal(s.estado, "vazio");
  assert.equal(s.texto, "Sem dados de custo");
});

test("situacaoCusto: automática sem pessoa só precisa de frequência", () => {
  assert.equal(sit({ modo: "automatica", frequenciaMensal: 100 }).estado, "completo");
  assert.deepEqual(sit({ modo: "automatica" }).faltando, ["frequencia"]);
  assert.equal(sit({ modo: "automatica" }).estado, "incompleto");
});

test("resumoCenario: ranking por custo e lista de incompletas", () => {
  const r = resumoCenario(
    {
      nodes: [
        etapa("barata", { tempoMinutos: 10, frequenciaMensal: 10, cargoId: "op" }),
        etapa("cara", { tempoMinutos: 60, frequenciaMensal: 20, cargoId: "op" }),
        etapa("semCargo", { tempoMinutos: 60, frequenciaMensal: 20 }),
      ],
      edges: [],
    },
    ctx,
  );
  assert.deepEqual(r.ranking.map((e) => e.id), ["cara", "barata", "semCargo"]);
  assert.deepEqual(r.etapasIncompletas.map((e) => e.id), ["semCargo"]);
});

test("rotuloConector: SIM/NÃO normalizados, demais rótulos intactos", () => {
  for (const t of ["Sim", "sim", "SIM", " s ", "True", "yes"]) assert.deepEqual(rotuloConector(t), { texto: "SIM", tom: "sim" });
  for (const t of ["Não", "nao", "NÃO", "N", "false", "No"]) assert.deepEqual(rotuloConector(t), { texto: "NÃO", tom: "nao" });
  assert.deepEqual(rotuloConector("Urgente"), { texto: "Urgente", tom: null });
  assert.deepEqual(rotuloConector(undefined), { texto: "", tom: null });
});
