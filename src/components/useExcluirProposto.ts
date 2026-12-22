"use client";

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
    if (!(await confirmar(`Excluir o cenário Proposto de "${fluxo.nome}"? O Atual não é alterado.\n\nVocê pode desfazer logo em seguida (Ctrl+Z).`))) return;
    atualizarFluxo(cliente.id, fluxo.id, removerProposto);
    selecionar({ cenario: "atual", visao: "desenho", etapaSelecionadaId: null });
    avisarExclusao("Cenário Proposto excluído");
  };
}
