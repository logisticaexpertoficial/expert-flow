"use client";

import { useEffect, type RefObject } from "react";

const FOCAVEIS = 'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])';

/**
 * Modal acessível: leva o foco para dentro ao abrir, prende o Tab/Shift+Tab na caixa
 * e devolve o foco ao botão que abriu quando fecha.
 * `ativo` deve ser verdadeiro só quando a caixa já está montada.
 */
export function useFocoNoModal(caixa: RefObject<HTMLElement | null>, ativo: boolean, inicial?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!ativo) return;
    const origem = document.activeElement as HTMLElement | null;
    const el = caixa.current;
    if (el && !el.contains(document.activeElement)) (inicial?.current ?? el.querySelector<HTMLElement>(FOCAVEIS) ?? el).focus();
    const tab = (e: KeyboardEvent) => {
      const c = caixa.current;
      if (e.key !== "Tab" || !c) return;
      const itens = Array.from(c.querySelectorAll<HTMLElement>(FOCAVEIS)).filter((i) => i.getClientRects().length > 0);
      if (!itens.length) { e.preventDefault(); c.focus(); return; }
      const primeiro = itens[0], ultimo = itens[itens.length - 1], atual = document.activeElement;
      if (!c.contains(atual)) { e.preventDefault(); (e.shiftKey ? ultimo : primeiro).focus(); }
      else if (e.shiftKey && (atual === primeiro || atual === c)) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && atual === ultimo) { e.preventDefault(); primeiro.focus(); }
    };
    document.addEventListener("keydown", tab);
    return () => {
      document.removeEventListener("keydown", tab);
      if (origem?.isConnected) origem.focus();
    };
  }, [ativo, caixa, inicial]);
}
