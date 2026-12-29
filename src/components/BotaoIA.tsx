"use client";

import { Sparkles } from "lucide-react";
import { foco } from "@/lib/foco";
import { useIA } from "@/lib/ia/estado";
import { usePreferencias } from "@/lib/preferencias";
import { useI18n } from "./IdiomaProvider";

/** Desconectada: abre a conexão. Conectada: abre o Rascunho, onde a IA organiza o texto. */
export function abrirIA() {
  useIA.getState().atualizar();
  if (useIA.getState().conectada) usePreferencias.getState().abrirRascunho(true);
  else useIA.getState().abrirJanela(true);
}

export default function BotaoIA() {
  const { t } = useI18n();
  const conectada = useIA((s) => s.conectada);
  const ia = t("ia.sigla");
  return (
    <button
      type="button"
      data-testid="botao-ia"
      data-conectada={conectada ? "sim" : "nao"}
      aria-label={conectada ? t("ia.conectadaAria") : t("ia.conectar")}
      title={conectada ? t("ia.conectadaDica") : t("ia.conectarDica")}
      onClick={abrirIA}
      className={`relative flex h-8 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-violet-200 bg-white px-2 text-sm font-medium text-violet-800 hover:bg-violet-50 max-sm:h-11 max-sm:w-11 max-sm:gap-0.5 max-sm:border-0 max-sm:bg-violet-50 max-sm:px-0 ${foco}`}
    >
      <Sparkles size={14} aria-hidden="true" />
      {conectada ? ia : <><span className="max-xl:hidden">{t("ia.conectar")}</span><span className="xl:hidden">{ia}</span></>}
      {conectada && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-economia max-sm:absolute max-sm:right-1 max-sm:top-1" />}
    </button>
  );
}
