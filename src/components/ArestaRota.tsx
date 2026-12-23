"use client";

import { memo } from "react";
import { BaseEdge, useStore, type EdgeProps, type ReactFlowState } from "reactflow";
import { caminhoArredondado, obstaculosProximos, posicaoRotulo, rotaOrtogonal, type Caixa, type Lado } from "@/lib/rotaAresta";

type CardCaixa = Caixa & { id: string };

/** Caixas dos cards no desenho (sem fases e sem ocultos). A chave em texto evita redesenhar a linha a cada zoom. */
function caixasDosCards(s: ReactFlowState): CardCaixa[] {
  const caixas: CardCaixa[] = [];
  for (const n of s.nodeInternals.values()) {
    if (n.hidden || n.type === "raia" || !n.width || !n.height) continue;
    const p = n.positionAbsolute ?? n.position;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    caixas.push({ id: n.id, left: p.x, top: p.y, right: p.x + n.width, bottom: p.y + n.height });
  }
  return caixas;
}
const mesmaLista = (a: CardCaixa[], b: CardCaixa[]) =>
  a.length === b.length && a.every((c, i) => c.id === b[i].id && c.left === b[i].left && c.top === b[i].top && c.right === b[i].right && c.bottom === b[i].bottom);

/** Largura aproximada do rótulo (px), para achar um trecho da linha onde ele não cubra card. */
function larguraRotulo(label: EdgeProps["label"]) {
  return typeof label === "string" ? label.length * 8 + 16 : 30;
}

/**
 * Reteste de 23/12: ligação em degrau que desvia dos cards e põe o rótulo num trecho livre.
 * Registrada como "smoothstep" no canvas, então todo o resto (seleção, rótulo, tracejado, seta) segue igual.
 */
function ArestaRota({
  id, source, target, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition,
  label, labelStyle, labelShowBg, labelBgStyle, labelBgPadding, labelBgBorderRadius,
  style, markerEnd, markerStart, interactionWidth, pathOptions,
}: EdgeProps & { pathOptions?: { borderRadius?: number } }) {
  const cards = useStore(caixasDosCards, mesmaLista);
  const caixaOrigem = cards.find((c) => c.id === source);
  const caixaDestino = cards.find((c) => c.id === target);
  const origem = { x: sourceX, y: sourceY };
  const destino = { x: targetX, y: targetY };
  const outros = obstaculosProximos(cards.filter((c) => c.id !== source && c.id !== target), origem, destino);
  const pontos = rotaOrtogonal(origem, sourcePosition as Lado, destino, targetPosition as Lado, outros, caixaOrigem, caixaDestino);
  const caminho = caminhoArredondado(pontos, pathOptions?.borderRadius ?? 10);
  const rotulo = label ? posicaoRotulo(pontos, cards, larguraRotulo(label), 24) : { x: 0, y: 0 };
  return (
    <BaseEdge
      id={id}
      path={caminho}
      labelX={rotulo.x}
      labelY={rotulo.y}
      label={label}
      labelStyle={labelStyle}
      labelShowBg={labelShowBg}
      labelBgStyle={labelBgStyle}
      labelBgPadding={labelBgPadding}
      labelBgBorderRadius={labelBgBorderRadius}
      style={style}
      markerEnd={markerEnd}
      markerStart={markerStart}
      interactionWidth={interactionWidth}
    />
  );
}

export default memo(ArestaRota);
