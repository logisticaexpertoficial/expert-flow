"use client";

import { Sparkles } from "lucide-react";
import { foco } from "@/lib/foco";
import { useIA } from "@/lib/ia/estado";
import { usePreferencias } from "@/lib/preferencias";

/** Desconectada: abre a conexão. Conectada: abre o Rascunho, onde a IA organiza o texto. */
export function abrirIA() {
  useIA.getState().atualizar();
  if (useIA.getState().conectada) usePreferencias.getState().abrirRascunho(true);
  else useIA.getState().abrirJanela(true);
}

export default function BotaoIA() {
  const conectada = useIA((s) => s.conectada);
  return (
    <button
      type="button"
      data-testid="botao-ia"
      data-conectada={conectada ? "sim" : "nao"}
      aria-label={conectada ? "IA conectada: organizar um texto" : "Conectar IA"}
      title={conectada ? "IA conectada. Abrir o Rascunho para organizar um texto" : "Conectar IA: organiza conversas e anotações em passos do processo"}
      onClick={abrirIA}
      className={`relative flex h-8 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-violet-200 bg-white px-2 text-sm font-medium text-violet-800 hover:bg-violet-50 max-sm:h-11 max-sm:w-11 max-sm:gap-0.5 max-sm:border-0 max-sm:bg-violet-50 max-sm:px-0 ${foco}`}
    >
      <Sparkles size={14} aria-hidden="true" />
      {conectada ? "IA" : <><span className="max-xl:hidden">Conectar IA</span><span className="xl:hidden">IA</span></>}
      {conectada && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-economia max-sm:absolute max-sm:right-1 max-sm:top-1" />}
    </button>
  );
}
