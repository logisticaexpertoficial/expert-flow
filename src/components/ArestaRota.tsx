"use client";

import { memo } from "react";
import { BaseEdge, internalsSymbol, useStore, type EdgeProps, type ReactFlowState } from "reactflow";
import { fonteRotuloElemento } from "@/lib/lod";
import { caixaRotuloElemento, caminhoArredondado, obstaculosProximos, posicaoRotulo, rotaOrtogonal, rotasDoFluxo, type Caixa, type Lado, type PedidoRota, type Ponto } from "@/lib/rotaAresta";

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

/** Ponto de conexão de uma ponta, pela mesma conta do React Flow (usado para traçar todas as ligações juntas). */
function ponta(s: ReactFlowState, noId: string, papel: "source" | "target", alcaId: string | null | undefined) {
  const no = s.nodeInternals.get(noId);
  const alcas = no?.[internalsSymbol]?.handleBounds?.[papel];
  const alca = alcaId ? alcas?.find((h) => h.id === alcaId) : alcas?.[0];
  const p = no?.positionAbsolute;
  if (!no || no.hidden || !alca || !p) return null;
  const lado = alca.position as Lado;
  const x = p.x + alca.x + (lado === "left" ? 0 : lado === "right" ? alca.width : alca.width / 2);
  const y = p.y + alca.y + (lado === "top" ? 0 : lado === "bottom" ? alca.height : alca.height / 2);
  return Number.isFinite(x) && Number.isFinite(y) ? { ponto: { x, y }, lado } : null;
}

/** Nomes fora das formas (Decisão, início e fim): a linha também desvia deles. */
function caixasDosRotulos(s: ReactFlowState): CardCaixa[] {
  const fonte = fonteRotuloElemento(s.transform[2]);
  return caixasDosCards(s).flatMap((c) => {
    const no = s.nodeInternals.get(c.id)!;
    const tipo = no.type;
    return tipo === "decisao" || tipo === "inicio" || tipo === "fim"
      ? [{ id: c.id, ...caixaRotuloElemento(tipo, String((no.data as { label?: unknown }).label ?? ""), c, fonte) }]
      : [];
  });
}

// Uma conta só por mudança do desenho, compartilhada por todas as ligações (zoom e arrasto da tela não recalculam).
const calculadas = new WeakMap<ReactFlowState["nodeInternals"], { edges: ReactFlowState["edges"]; fonte: number; rotas: Map<string, Ponto[]> }>();
function rotasDaLoja(s: ReactFlowState): Map<string, Ponto[]> {
  const pronta = calculadas.get(s.nodeInternals);
  // O nome fora da forma muda de tamanho com o zoom: o traçado acompanha.
  const fonte = fonteRotuloElemento(s.transform[2]);
  if (pronta?.edges === s.edges && pronta.fonte === fonte) return pronta.rotas;
  const pedidos: PedidoRota[] = [];
  for (const e of s.edges) {
    if (e.hidden) continue;
    const a = ponta(s, e.source, "source", e.sourceHandle), b = ponta(s, e.target, "target", e.targetHandle);
    if (!a || !b) continue;
    pedidos.push({ id: e.id, source: e.source, target: e.target, retorno: e.data?.tipo === "retorno", origem: a.ponto, ladoOrigem: a.lado, destino: b.ponto, ladoDestino: b.lado });
  }
  const rotas = rotasDoFluxo(pedidos, new Map(caixasDosCards(s).map((c) => [c.id, c])), caixasDosRotulos(s));
  calculadas.set(s.nodeInternals, { edges: s.edges, fonte, rotas });
  return rotas;
}
const mesmaRota = (a?: Ponto[], b?: Ponto[]) =>
  a === b || (!!a && !!b && a.length === b.length && a.every((p, i) => p.x === b[i].x && p.y === b[i].y));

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
  const calculada = useStore((s) => rotasDaLoja(s).get(id), mesmaRota);
  const rotulos = useStore(caixasDosRotulos, mesmaLista);
  const caixaOrigem = cards.find((c) => c.id === source);
  const caixaDestino = cards.find((c) => c.id === target);
  const origem = { x: sourceX, y: sourceY };
  const destino = { x: targetX, y: targetY };
  const outros = obstaculosProximos([...cards.filter((c) => c.id !== source && c.id !== target), ...rotulos], origem, destino);
  // Sem as medidas das alças (primeiro quadro), traça sozinha a partir das pontas recebidas.
  const pontos = calculada ?? rotaOrtogonal(origem, sourcePosition as Lado, destino, targetPosition as Lado, outros, caixaOrigem, caixaDestino);
  const caminho = caminhoArredondado(pontos, pathOptions?.borderRadius ?? 10);
  const rotulo = label ? posicaoRotulo(pontos, [...cards, ...rotulos], larguraRotulo(label), 24) : { x: 0, y: 0 };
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
