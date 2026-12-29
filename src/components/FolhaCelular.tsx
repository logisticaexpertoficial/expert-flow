"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { foco } from "@/lib/foco";
import { useDevolverFoco } from "./useDevolverFoco";
import { useI18n } from "./IdiomaProvider";

/** Vale só para o gesto em curso: se ele virar arrasto (sem clique), o próximo toque desarma. */
function engolirProximoClique() {
  const engolir = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener("click", engolir, { capture: true, once: true });
  window.addEventListener("pointerdown", () => window.removeEventListener("click", engolir, true), { capture: true, once: true });
}

/**
 * Folha inferior do celular, com a mesma altura máxima da folha da atividade: o desenho continua à vista em cima.
 * Fecha no X, com Esc ou ao tocar fora.
 */
export default function FolhaCelular({ titulo, testId, fechar, children }: { titulo: string; testId: string; fechar: () => void; children: ReactNode }) {
  const { t } = useI18n();
  const caixa = useRef<HTMLDivElement>(null);
  useDevolverFoco();
  useEffect(() => {
    caixa.current?.focus({ preventScroll: true });
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Element | null;
      if (caixa.current?.contains(alvo) || alvo?.closest?.("[role=dialog], [aria-expanded=true]")) return;
      // Toque no desenho só fecha a folha: o clique que vem em seguida não pode selecionar o card atrás.
      if (alvo?.closest?.(".react-flow__renderer")) engolirProximoClique();
      fechar();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    document.addEventListener("pointerdown", fora, true);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", fora, true);
      document.removeEventListener("keydown", esc);
    };
  }, [fechar]);
  return createPortal(
    <div
      ref={caixa}
      role="dialog"
      aria-label={titulo}
      data-testid={testId}
      tabIndex={-1}
      className="fixed inset-x-0 bottom-0 z-40 max-h-[62%] overflow-y-auto overscroll-contain rounded-t-xl border-t bg-white px-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-sm shadow-2xl outline-none [&_.text-micro]:text-xs"
      // O portal continua dentro do React Flow na árvore do React: os toques não podem chegar ao desenho.
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.key !== "Escape" && e.stopPropagation()}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between bg-white pl-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-600">{titulo}</h2>
        <button type="button" onClick={fechar} aria-label={t("folha.fechar")} className={`flex items-center justify-center rounded-md text-gray-600 ${foco}`}><X size={18} aria-hidden="true" /></button>
      </div>
      {children}
    </div>,
    document.body,
  );
}
