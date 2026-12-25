import { C, R, S, linha, montar, putaway, recebimento, separacao, inventario, expedicao, type Lig } from "./modeloArmazemReferencia.ts";
import type { Cenario } from "./tipos.ts";

// v0.6.0 — Essenciais de logística (80/20): as 5 frentes que concentram tempo e custo de um
// armazém (recebimento, armazenagem, picking, inventário e expedição), cada uma com Atual × Proposto
// e as caixas já ligadas a Gente (responsável + envolvidos), Recursos e Sistemas. Reaproveitam o
// desenho do modelo de referência de armazém e só acrescentam os vínculos multi (quem mais participa e
// que equipamento a atividade usa). Valores de DEMONSTRAÇÃO: o usuário calibra depois.

/** Vínculos extras por id de atividade: env = também envolvidos; rec = recursos (substitui o padrão). */
export type Vinculos = Record<string, { env?: string[]; rec?: string[] }>;

/** Aplica os vínculos multi a um cenário (devolve uma cópia; atividades não citadas ficam iguais). */
export function aplicarVinculos(c: Cenario, v: Vinculos): Cenario {
  return {
    ...c,
    nodes: c.nodes.map((n) => {
      const x = v[n.id];
      if (!x || n.type !== "etapa") return n;
      return {
        ...n,
        data: {
          ...n.data,
          ...(x.rec ? { recursoIds: [...x.rec] } : {}),
          ...(x.env ? { envolvidosIds: x.env.filter((e) => e !== n.data.cargoId) } : {}),
        },
      };
    }),
  };
}

const ambos = (par: { atual: Cenario; proposto: Cenario }, v: Vinculos, vp: Vinculos = v) => ({
  atual: aplicarVinculos(par.atual, v),
  proposto: aplicarVinculos(par.proposto, vp),
});

// ---------- 1. Recebimento ----------
export function essencialRecebimento() {
  const comum: Vinculos = {
    r3: { env: [C.confRec], rec: [R.empilhadeira, R.docaRec] }, // descarregar: operador + conferente na doca
    q1: { env: [C.confRec] },
  };
  return ambos(recebimento(), { ...comum, r6: { rec: [R.impressora, R.docaRec] } }, { ...comum, r6: { rec: [R.impressora] } });
}

// ---------- 2. Armazenagem (putaway dirigido) ----------
const LIGS_PUTAWAY: Lig[] = [
  ...linha(["ini", "p1", "p2", "p3", "d1"]),
  ["d1", "p4", "Sim", "baixo"],
  ["d1", "p5", "Não"],
  ["p4", "p3", "", null, true],
  ["p5", "fim"],
];
function putawayProposto(): Cenario {
  const F = 2400; // 300 cargas × 8 paletes
  return montar(["Estoque", "Inventário"], [
    { id: "ini", tipo: "inicio", label: "Palete na área de espera", raia: 0, col: 0 },
    { id: "p1", label: "WMS dirige a tarefa no coletor (endereço por regra)", raia: 0, col: 1, min: 0.5, freq: F, cargo: C.empilhadeira, sis: [S.wms, S.rf], modo: "sistema" },
    { id: "p2", label: "Deslocar até o endereço dirigido", raia: 0, col: 2, min: 2.5, freq: F, cargo: C.empilhadeira, modo: "manual" },
    { id: "p3", label: "Bipar endereço + LPN no coletor", raia: 0, col: 3, min: 0.5, freq: F, cargo: C.empilhadeira, sis: [S.rf, S.wms], modo: "sistema" },
    { id: "d1", tipo: "decisao", label: "Endereço divergente ou ocupado?", raia: 0, col: 4 },
    { id: "p4", label: "WMS sugere alternativo; supervisor aprova", raia: 1, col: 5, min: 4, freq: 48, cargo: C.supervisor, sis: [S.wms], modo: "hibrida", env: [C.empilhadeira] },
    { id: "p5", label: "Saldo disponível no WMS em tempo real", raia: 0, col: 5, min: 0.2, freq: F, cargo: C.empilhadeira, sis: [S.wms], modo: "automatica", rec: [] },
    { id: "fim", tipo: "fim", label: "Estoque disponível", raia: 0, col: 6 },
  ], LIGS_PUTAWAY);
}
export function essencialArmazenagem() {
  // Atual: p4 (supervisor resolve com o operador) e p5 (baixa em lote no escritório, sem equipamento).
  return { atual: aplicarVinculos(putaway(), { p4: { env: [C.empilhadeira] }, p5: { rec: [] } }), proposto: putawayProposto() };
}

// ---------- 3. Picking (separação) ----------
export function essencialPicking() {
  const comum: Vinculos = {
    s4: { env: [C.empilhadeira], rec: [R.empilhadeira] }, // reabastecer a falta: supervisor + operador
    s5: { rec: [] }, // conferência no staging (não usa doca)
    s6: { rec: [R.paleteira] },
  };
  return ambos(separacao(), { ...comum, s1: { rec: [R.impressora] }, s5: { env: [C.separador], rec: [] } }, comum);
}

// ---------- 4. Inventário cíclico ----------
export function essencialInventario() {
  const v: Vinculos = {
    c2: { env: [C.empilhadeira], rec: [R.empilhadeira] }, // posições altas: analista conta, operador desce o palete
    c5: { env: [C.inventario] },
  };
  return ambos(inventario(), v);
}

// ---------- 5. Expedição ----------
export function essencialExpedicao(proposto: Cenario) {
  const v: Vinculos = {
    x3: { env: [C.embalador], rec: [R.impressora] },
    x4: { env: [C.confExp], rec: [R.empilhadeira, R.docaExp] }, // carregar: operador + conferente
    x6: { env: [C.confExp], rec: [R.docaExp] },
  };
  return ambos({ atual: expedicao(), proposto }, v);
}
