"use client";

import { useI18n } from "@/components/IdiomaProvider";
import { usePreferencias } from "@/lib/preferencias";

/**
 * "Pular para o conteúdo" (WCAG 2.4.1). Move o foco para o <main> sem trocar a URL:
 * em /compartilhar o relatório vem no "#" e um href nativo apagaria os dados da tela.
 */
export default function PularParaConteudo() {
  const { t } = useI18n();
  return (
    <a
      href="#conteudo-principal"
      onClick={(e) => {
        const alvo = document.getElementById("conteudo-principal");
        if (!alvo) return;
        e.preventDefault();
        if (!alvo.inert) return alvo.focus();
        // No celular a navegação aberta deixa o conteúdo inerte: fecha antes de levar o foco.
        usePreferencias.getState().definir({ nav: false });
        requestAnimationFrame(() => alvo.focus());
      }}
      className="sr-only [&:not(:focus)]:fixed focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-blue-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-400 print:hidden"
    >
      {t("comum.pular")}
    </a>
  );
}
