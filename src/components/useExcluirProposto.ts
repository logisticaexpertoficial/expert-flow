"use client";

import { t as tr } from "@/lib/i18n";
import { removerProposto } from "@/lib/operacoes";
import { useBlueprint } from "@/lib/store";
import type { Cliente, Fluxo } from "@/lib/tipos";
import { avisarExclusao } from "./AvisoDesfazer";
import { useDialogo } from "./Dialogo";

/** UX-22: "Excluir proposto" mora ao lado do estado do Proposto (antes: menu "⋯" com uma única ação). */
export function useExcluirProposto(cliente: Cliente | null | undefined, fluxo: Fluxo | null | undefined) {
  const { confirmar } = useDialogo();
  const atualizarFluxo = useBlueprint((s) => s.atualizarFluxo);
  const selecionar = useBlueprint((s) => s.selecionar);
  return async () => {
    if (!cliente || !fluxo) return;
    if (!(await confirmar(tr("proposto.confirmarExcluirAtalho", { nome: fluxo.nome })))) return;
    atualizarFluxo(cliente.id, fluxo.id, removerProposto);
    selecionar({ cenario: "atual", visao: "desenho", etapaSelecionadaId: null });
    avisarExclusao(tr("proposto.excluido"));
  };
}
