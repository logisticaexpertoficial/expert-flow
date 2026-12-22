"use client";

import { useEffect, useRef } from "react";
import { Sparkles, X } from "lucide-react";
import { foco } from "@/lib/foco";
import { useIA } from "@/lib/ia/estado";
import { usePreferencias } from "@/lib/preferencias";
import ConexaoIA from "./ConexaoIA";
import { useFocoNoModal } from "./useFocoNoModal";

/** Conexão da IA sem passar pelo Rascunho. No celular, folha inferior. Ao conectar, abre o Rascunho, onde a IA trabalha. */
export default function ConectarIADialog() {
  const erro = useIA((s) => s.erro);
  const abrirJanela = useIA((s) => s.abrirJanela);
  const caixa = useRef<HTMLDivElement>(null);
  useFocoNoModal(caixa, true);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && abrirJanela(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [abrirJanela]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 max-sm:items-end max-sm:p-0" onClick={(e) => e.target === e.currentTarget && abrirJanela(false)}>
      <div ref={caixa} role="dialog" aria-modal="true" aria-labelledby="titulo-conectar-ia" tabIndex={-1} className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-5 shadow-2xl outline-none max-sm:rounded-b-none max-sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="mb-2 flex items-center gap-2">
          <Sparkles size={18} aria-hidden="true" className="shrink-0 text-violet-700" />
          <h2 id="titulo-conectar-ia" className="mr-auto text-lg font-semibold text-gray-900">Conectar IA</h2>
          <button type="button" onClick={() => abrirJanela(false)} aria-label="Fechar" className={`flex items-center justify-center rounded-md p-1 text-gray-600 hover:bg-gray-100 ${foco}`}><X size={18} aria-hidden="true" /></button>
        </div>
        <p className="mb-3 text-sm text-gray-700">Cole uma conversa ou anotação, e a IA separa os passos do processo e aponta o que falta perguntar.</p>
        {erro && <p role="alert" className="mb-3 text-sm font-medium text-red-700">{erro}</p>}
        <ConexaoIA texto="" aoConectar={() => { abrirJanela(false); usePreferencias.getState().abrirRascunho(true); }} />
        <p className="mt-3 border-t pt-3 text-xs text-gray-600">Usa a sua conta do OpenRouter, que cobra pelo uso. Nada é enviado sem você ver o texto antes. Sem IA, o app funciona igual.</p>
      </div>
    </div>
  );
}
