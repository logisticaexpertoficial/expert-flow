"use client";

import { CheckCircle2, Trash2 } from "lucide-react";
import PainelProblemas from "./PainelProblemas";
import type { Problema } from "@/lib/checarFluxo";
import { ehEstadoProposto, rotuloEstadoProposto } from "@/lib/estadoProposto";
import type { EstadoProposto } from "@/lib/tipos";
import { useI18n } from "./IdiomaProvider";

/**
 * UX-10/UX-20: uma única faixa de estado embaixo do desenho.
 * Substitui o selo do topo e o painel flutuante de problemas: cenário e estado à esquerda,
 * pendências como indicador (abre a lista, cada item leva ao elemento) à direita.
 */
export default function BarraStatus({ nomeFluxo, aberto, estado, onEstado, onExcluir, problemas, temElementos, irPara }: {
  /** Nome do fluxo, mostrado só no celular (no topo ele não cabe). */
  nomeFluxo: string;
  aberto: "atual" | "proposto";
  estado: EstadoProposto | null;
  onEstado: (e: EstadoProposto) => void;
  /** UX-22: exclui o cenário Proposto (pede confirmação e permite desfazer). */
  onExcluir?: () => void;
  problemas: Problema[];
  temElementos: boolean;
  irPara: (elementoId: string) => void;
}) {
  const { t } = useI18n();
  return (
    <div data-testid="barra-status" className="absolute inset-x-0 bottom-0 z-20 flex min-h-6 flex-wrap items-center gap-x-1 gap-y-1 sm:gap-x-3 border-t max-sm:box-content max-sm:h-11 max-sm:flex-nowrap max-sm:whitespace-nowrap max-sm:pb-[env(safe-area-inset-bottom)] bg-white/95 px-3 text-micro leading-none text-gray-600">
      <span className="min-w-0 truncate font-semibold text-gray-800 sm:hidden">{nomeFluxo}</span>
      {/* No celular, com o seletor de estado ao lado, o cenário já está no topo: tudo cabe em uma linha. */}
      <span aria-hidden="true" className={estado ? "hidden" : "sm:hidden"}>·</span>
      <span className={`font-semibold text-gray-800 ${estado ? "max-sm:hidden" : ""}`}>{aberto === "proposto" ? t("comum.proposto") : t("comum.atual")}</span>
      {aberto === "proposto" && estado && (
        <select
          data-testid="estado-proposto-badge"
          aria-label={t("status.estadoProposto")}
          value={estado}
          onChange={(e) => { if (ehEstadoProposto(e.target.value)) onEstado(e.target.value); }}
          className={`h-5 shrink-0 rounded-md max-sm:h-11 max-sm:rounded-none max-sm:border-0 max-sm:!text-xs border px-1 text-micro ${estado === "rascunho" ? "text-amber-900 bg-amber-50 border-amber-300" : "bg-gray-50 text-gray-700"}`}
        >
          {(["rascunho", "em_validacao", "aprovado"] as const).map((v) => <option key={v} value={v}>{rotuloEstadoProposto(v)}</option>)}
        </select>
      )}
      {aberto === "proposto" && onExcluir && (
        <button
          type="button"
          data-testid="excluir-proposto"
          onClick={onExcluir}
          title={t("status.excluirPropostoTitulo")}
          className="inline-flex h-5 items-center gap-1 rounded-md px-1 text-micro text-gray-700 hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 max-sm:hidden"
        >
          <Trash2 size={12} aria-hidden="true" /> {t("proposto.excluir")}
        </button>
      )}
      {aberto === "proposto" && estado === "rascunho" && (
        <span className="max-sm:hidden rounded-md border border-amber-300 bg-amber-50 px-1 py-0.5 text-amber-900">
          {t("status.rascunhoAviso")}
        </span>
      )}
      <span className="ml-auto flex shrink-0 items-center gap-3">
        <span data-testid="dica-paleta" className="text-micro text-gray-600 max-sm:hidden" title={t("menuCelular.buscar")}>
          <kbd className="rounded-md border bg-white px-1">Ctrl K</kbd> {t("status.buscar")}
        </span>
        {problemas.length > 0 ? (
          <PainelProblemas problemas={problemas} irPara={irPara} />
        ) : temElementos ? (
          <span data-testid="sem-problemas" className="inline-flex items-center gap-1 text-economia"><CheckCircle2 size={14} aria-hidden="true" /> {t("status.semPendencias")}<span className="max-sm:hidden"> {t("status.noFluxo")}</span></span>
        ) : null}
      </span>
    </div>
  );
}
