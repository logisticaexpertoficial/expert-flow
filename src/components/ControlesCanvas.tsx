"use client";

import { Maximize, Redo2, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import { useReactFlow, Controls, MiniMap, type Node } from "reactflow";

import { duracaoAnimacao } from "@/lib/movimento";
import { useBlueprint } from "@/lib/store";
import { tipoDoNo } from "@/lib/elementos";
import { INFO_MODO } from "@/lib/modos";
import { useI18n } from "./IdiomaProvider";
import type { TipoNo } from "@/lib/tipos";
import type { EtapaData, EtapaNode } from "@/lib/tipos";

/** A7 — Minimapa: cor por tipo (atividade = cor do modo); fase transparente, só contorno. */
export const MINIMAPA_MIN_NOS = 6;
/** Acima disso a miniatura (um retângulo SVG por nó, redesenhado a cada movimento) custa mais do que ajuda. */
export const MINIMAPA_MAX_NOS = 800;
const COR_MINIMAPA: Record<TipoNo, string> = {
  etapa: "#94a3b8",
  inicio: "#16a34a",
  fim: "#dc2626",
  decisao: "#d97706",
  subprocesso: "#0891b2",
  raia: "transparent",
};
export function corMinimapa(node: Node): string {
  const tipo = tipoDoNo(node as Pick<EtapaNode, "type">);
  if (tipo === "etapa") return INFO_MODO[(node.data as EtapaData | undefined)?.modo as keyof typeof INFO_MODO]?.cor ?? COR_MINIMAPA.etapa;
  return COR_MINIMAPA[tipo];
}
const contornoMinimapa = (node: Node) => (tipoDoNo(node as Pick<EtapaNode, "type">) === "raia" ? "#94a3b8" : "transparent");

export function ControlesCanvas({ enquadrar, nosNoMapa }: { enquadrar: () => void; nosNoMapa: number }) {
  const { t } = useI18n();
  const { zoomIn, zoomOut } = useReactFlow();
  const podeDesfazer = useBlueprint((s) => s.podeDesfazer);
  const podeRefazer = useBlueprint((s) => s.podeRefazer);
  const desfazer = useBlueprint((s) => s.desfazer);
  const refazer = useBlueprint((s) => s.refazer);
  return (
    <>
      <Controls
        showZoom={false}
        showFitView={false}
        showInteractive={false}
        aria-label={t("controles.titulo")}
      >
        <button
          className="react-flow__controls-button disabled:cursor-not-allowed disabled:opacity-40"
          title={t("controles.desfazerTitulo")}
          aria-label={t("comum.desfazer")}
          disabled={!podeDesfazer}
          onClick={desfazer}
        >
          <Undo2 size={14} aria-hidden="true" />
        </button>
        <button
          className="react-flow__controls-button disabled:cursor-not-allowed disabled:opacity-40 max-sm:!hidden"
          title={t("controles.refazerTitulo")}
          aria-label={t("comum.refazer")}
          disabled={!podeRefazer}
          onClick={refazer}
        >
          <Redo2 size={14} aria-hidden="true" />
        </button>
        <button
          className="react-flow__controls-button max-sm:!hidden"
          title={t("controles.ampliarTitulo")}
          aria-label={t("controles.ampliar")}
          onClick={() => zoomIn({ duration: duracaoAnimacao(150) })}
        >
          <ZoomIn size={14} aria-hidden="true" />
        </button>
        <button
          className="react-flow__controls-button max-sm:!hidden"
          title={t("controles.reduzirTitulo")}
          aria-label={t("controles.reduzir")}
          onClick={() => zoomOut({ duration: duracaoAnimacao(150) })}
        >
          <ZoomOut size={14} aria-hidden="true" />
        </button>
        <button
          className="react-flow__controls-button"
          title={t("controles.enquadrar")}
          aria-label={t("controles.enquadrar")}
          onClick={enquadrar}
        >
          <Maximize size={14} aria-hidden="true" />
        </button>
      </Controls>
      {nosNoMapa >= MINIMAPA_MIN_NOS && nosNoMapa <= MINIMAPA_MAX_NOS && (
        <MiniMap
          ariaLabel={t("controles.miniatura")}
          pannable
          zoomable
          nodeColor={corMinimapa}
          nodeStrokeColor={contornoMinimapa}
          nodeStrokeWidth={2}
          nodeBorderRadius={3}
          maskColor="rgba(241, 245, 249, 0.7)"
          // Em janela baixa a miniatura cobriria o card de custo.
          className="max-sm:!hidden [@media(max-height:639px)]:!hidden"
        />
      )}
    </>
  );
}
