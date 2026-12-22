import { atividadesDoCenario, custoEtapa, situacaoCusto, type ContextoCusto } from "./custos.ts";
import { tipoDoNo } from "./elementos.ts";
import type { Cenario, EtapaNode } from "./tipos.ts";

// Lente "Ver como cargo": destaca as atividades e raias de um cargo e esmaece o resto.
// F2: subprocessos entram na lente (o nó fica em destaque se o cargo atua no fluxo apontado,
// e o resumo soma as atividades do cargo na árvore inteira, com proteção contra ciclos).

export type FocoLente = "normal" | "destaque" | "esmaecido";

export function focoLente(
  node: Pick<EtapaNode, "type" | "data">,
  cargoId: string | null,
  /** Para nós Subprocesso: o cargo atua no fluxo apontado (árvore inteira)? */
  subprocessoTemCargo = false,
): FocoLente {
  if (!cargoId) return "normal";
  const tipo = tipoDoNo(node);
  if (tipo === "etapa") return node.data.cargoId === cargoId ? "destaque" : "esmaecido";
  if (tipo === "raia") return node.data.raiaTipo === "cargo" && node.data.raiaRefId === cargoId ? "destaque" : "esmaecido";
  if (tipo === "subprocesso") return subprocessoTemCargo ? "destaque" : "esmaecido";
  return "esmaecido";
}

type Modo = "atual" | "proposto";

function modoDe(cenario: Cenario, ctx: ContextoCusto): Modo {
  return ctx.fluxos?.some((f) => f.proposto === cenario) ? "proposto" : "atual";
}

/** Cenário do fluxo apontado que vale para o modo (Proposto cai no Atual se não houver). */
function cenarioFilho(fluxoRefId: string | null | undefined, modo: Modo, ctx: ContextoCusto): Cenario | null {
  const f = ctx.fluxos?.find((x) => x.id === fluxoRefId);
  if (!f) return null;
  return modo === "proposto" ? (f.proposto ?? f.atual) : f.atual;
}

function percorrer(cenario: Cenario, modo: Modo, ctx: ContextoCusto, visita: (c: Cenario, profundidade: number) => void, vistos = new Set<Cenario>(), prof = 0) {
  if (vistos.has(cenario)) return;
  vistos.add(cenario);
  visita(cenario, prof);
  for (const n of cenario.nodes) {
    if (n.type !== "subprocesso") continue;
    const filho = cenarioFilho(n.data.fluxoRefId, modo, ctx);
    if (filho) percorrer(filho, modo, ctx, visita, vistos, prof + 1);
  }
}

/** O cargo tem atividade no fluxo apontado pelo subprocesso (ou mais abaixo)? */
export function subprocessoTemCargo(
  fluxoRefId: string | null | undefined,
  cargoId: string,
  ctx: ContextoCusto,
  modo: Modo = "atual",
): boolean {
  const raiz = cenarioFilho(fluxoRefId, modo, ctx);
  if (!raiz) return false;
  let achou = false;
  percorrer(raiz, modo, ctx, (c) => {
    if (!achou && atividadesDoCenario(c).some((n) => n.data.cargoId === cargoId)) achou = true;
  });
  return achou;
}

/**
 * Quanto o cargo pesa no cenário aberto, incluindo subprocessos (árvore inteira, cada fluxo
 * apontado conta uma vez). `emSubprocessos` = quantas dessas atividades estão em subprocessos.
 */
export function resumoLente(cenario: Cenario, cargoId: string, ctx: ContextoCusto, modo: Modo = modoDe(cenario, ctx)) {
  let atividades = 0, mensal = 0, horasMes = 0, emSubprocessos = 0, incompletas = 0;
  percorrer(cenario, modo, ctx, (c, prof) => {
    for (const n of atividadesDoCenario(c)) {
      if (n.data.cargoId !== cargoId) continue;
      const custo = custoEtapa(n, ctx);
      atividades++;
      if (situacaoCusto(custo).estado !== "completo") incompletas++;
      mensal += custo.mensal;
      horasMes += custo.horasMes;
      if (prof > 0) emSubprocessos++;
    }
  });
  return { atividades, mensal, horasMes, emSubprocessos, incompletas };
}
