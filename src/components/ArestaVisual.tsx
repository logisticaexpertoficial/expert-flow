import { MarkerType } from "reactflow";
import type { DestaqueAresta } from "@/lib/conexoes";
import { COR_HANDOFF, rotuloPassagem } from "@/lib/handoffs";
import type { Aresta } from "@/lib/tipos";

const TOM_ROTULO = {
  sim: { fill: "#065f46", bg: "#d1fae5", borda: "#059669" },
  nao: { fill: "#991b1b", bg: "#fee2e2", borda: "#dc2626" },
  outro: { fill: "#334155", bg: "#ffffff", borda: "#cbd5e1" },
} as const;

/** A5 — Cor e espessura das linhas: mais visíveis que o cinza claro padrão, com seta no destino. */
const COR_ARESTA = "#64748b";
const ESPESSURA_ARESTA = 1.75;
/** Bloco 2 — Destaque: conexão selecionada e as ligadas ao card selecionado ficam azuis e mais grossas. */
export const COR_ARESTA_DESTAQUE = "#2563eb";
const ESPESSURA_ARESTA_DESTAQUE = 2.5;
/** Bloco 2 — Área de clique da linha (px de tela): fica fácil acertar a conexão sem mirar no traço fino. */
const AREA_CLIQUE_ARESTA = 24;
/** Bloco 2 — Cantos arredondados nos degraus: dá para seguir a linha nas curvas sem confundir com cruzamentos. */
const RAIO_CURVA_ARESTA = 10;
/** Aparência do conector no canvas: rótulo em pílula (SIM verde, NÃO vermelho), retorno tracejado, seta de direção. */
export function arestaVisual(e: Aresta, destaque: DestaqueAresta = null, handoff?: string) {
  const { texto, tom, soIcone } = rotuloPassagem(e.data?.rotulo, handoff);
  const cor = TOM_ROTULO[tom ?? "outro"];
  const retorno = e.data?.tipo === "retorno";
  const traco = destaque ? COR_ARESTA_DESTAQUE : handoff ? COR_HANDOFF : retorno ? "#475569" : COR_ARESTA;
  return {
    ...e,
    type: "smoothstep",
    pathOptions: retorno ? { offset: 24, borderRadius: 8 } : { borderRadius: RAIO_CURVA_ARESTA },
    interactionWidth: AREA_CLIQUE_ARESTA,
    selected: destaque === "selecionada" ? true : (e as { selected?: boolean }).selected,
    // Destacada passa por cima das outras (e das molduras de fase).
    zIndex: destaque ? 1 : 0,
    className: destaque ? `aresta-destaque aresta-${destaque}` : undefined,
    label: handoff ? <tspan role="img" aria-label={`${texto} — ${handoff}`} pointerEvents="all"><title>{handoff}</title>{texto}</tspan> : texto || (e.data?.tipo === "retorno" && destaque ? "retorno" : undefined),
    labelShowBg: true,
    labelStyle: { fill: soIcone ? COR_HANDOFF : cor.fill, fontSize: soIcone ? 11 : 13, fontWeight: soIcone ? 400 : 700, letterSpacing: tom ? "0.04em" : undefined },
    labelBgStyle: { fill: cor.bg, stroke: destaque ? COR_ARESTA_DESTAQUE : cor.borda, strokeWidth: 1 },
    labelBgPadding: [7, 4] as [number, number],
    labelBgBorderRadius: 4,
    style: {
      stroke: traco,
      strokeWidth: destaque ? ESPESSURA_ARESTA_DESTAQUE : ESPESSURA_ARESTA,
      strokeDasharray: e.data?.tipo === "retorno" ? "6 4" : undefined,
    },
    markerEnd: { type: MarkerType.ArrowClosed, color: traco, width: 16, height: 16 },
  };
}
