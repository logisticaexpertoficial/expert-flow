"use client";

import { useEffect, useState } from "react";
import { useBlueprint } from "@/lib/store";
import { useI18n } from "./IdiomaProvider";

const TEXTO = {
  desfazer: "historico.desfeito",
  refazer: "historico.refeito",
  "nada-desfazer": "historico.nadaDesfazer",
  "nada-refazer": "historico.nadaRefazer",
} as const;

/** Confirmação passageira do Ctrl+Z / Ctrl+Shift+Z (não é controle permanente: some em 2,5 s). */
export default function AvisoHistorico() {
  const { t } = useI18n();
  const aviso = useBlueprint((s) => s.avisoHistorico);
  const [avisoInicial] = useState(aviso);
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    if (!aviso || aviso === avisoInicial) return;
    setVisivel(true);
    const espera = setTimeout(() => setVisivel(false), 2500);
    return () => clearTimeout(espera);
  }, [aviso, avisoInicial]);
  return (
    <div
      // Região viva sem role="status": anuncia a leitores de tela sem competir com o status "Salvo".
      aria-live="polite"
      aria-atomic="true"
      data-testid="aviso-historico"
      className={`pointer-events-none fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-gray-900/90 px-3 py-1.5 text-xs text-white shadow transition-opacity ${visivel && aviso ? "opacity-100" : "opacity-0"}`}
    >
      {visivel && aviso ? t(TEXTO[aviso.tipo]) : ""}
    </div>
  );
}
