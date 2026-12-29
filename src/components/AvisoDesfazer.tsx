"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { Undo2 } from "lucide-react";
import { useBlueprint } from "@/lib/store";
import { useI18n } from "./IdiomaProvider";
import type { Cliente } from "@/lib/tipos";

// B8 — Aviso "Atividade excluída · Desfazer". Usa o Desfazer global (histórico) e só desfaz se nada
// mudou depois da exclusão; senão o aviso some e Ctrl+Z continua valendo.

type Aviso = { texto: string; depois: Cliente[] | undefined; em: number };
const useAviso = create<{ aviso: Aviso | null; definir: (a: Aviso | null) => void }>((set) => ({
  aviso: null,
  definir: (aviso) => set({ aviso }),
}));

/** Chame logo depois de gravar a exclusão. */
export function avisarExclusao(texto: string) {
  useAviso.getState().definir({ texto, depois: useBlueprint.getState().dados?.clientes, em: Date.now() });
}

export default function AvisoDesfazer() {
  const { t } = useI18n();
  const aviso = useAviso((s) => s.aviso);
  const definir = useAviso((s) => s.definir);
  const clientes = useBlueprint((s) => s.dados?.clientes);
  useEffect(() => {
    if (!aviso) return;
    const prazo = setTimeout(() => definir(null), 8000);
    return () => clearTimeout(prazo);
  }, [aviso, definir]);
  // Outra mudança depois da exclusão: o botão deixaria de desfazer a exclusão — some.
  useEffect(() => {
    if (aviso && clientes !== aviso.depois) definir(null);
  }, [clientes, aviso, definir]);
  if (!aviso) return null;
  return (
    <div
      role="status"
      data-testid="aviso-desfazer"
      className="fixed bottom-14 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-gray-900/95 py-1.5 pl-4 pr-1.5 text-xs text-white shadow-lg"
    >
      <span className="max-w-[60vw] truncate" title={aviso.texto}>{aviso.texto}</span>
      <button
        onClick={() => {
          definir(null);
          useBlueprint.getState().desfazer();
        }}
        className="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 font-medium hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <Undo2 size={12} aria-hidden="true" /> {t("comum.desfazer")}
      </button>
    </div>
  );
}
