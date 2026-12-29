"use client";

import { useEffect } from "react";

/**
 * Caixas não modais (popover, folha, edição rápida): quando fecham com o foco dentro,
 * o foco volta a quem abriu em vez de se perder no <body>.
 */
export function useDevolverFoco(destino?: () => HTMLElement | null) {
  useEffect(() => {
    const origem = document.activeElement as HTMLElement | null;
    return () => {
      if (document.activeElement && document.activeElement !== document.body) return;
      const alvo = destino?.() ?? origem;
      if (alvo?.isConnected) alvo.focus({ preventScroll: true });
    };
    // Só na montagem e desmontagem da caixa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
