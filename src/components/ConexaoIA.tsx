"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { foco } from "@/lib/foco";
import { useIA } from "@/lib/ia/estado";
import { useI18n } from "./IdiomaProvider";

export const primarioIA = `inline-flex min-h-11 items-center gap-1.5 rounded-md bg-violet-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-800 disabled:opacity-50 ${foco}`;

/** Os dois jeitos de conectar: login no OpenRouter (um clique) ou uma chave que a pessoa já tem. */
export default function ConexaoIA({ texto, aoConectar }: { texto: string; aoConectar?: () => void }) {
  const { t } = useI18n();
  const { conectar, usarChave } = useIA();
  const [lembrar, setLembrar] = useState(false);
  const [chave, setChave] = useState("");
  const [conferindo, setConferindo] = useState(false);

  const usar = async () => {
    setConferindo(true);
    const ok = await usarChave(chave, lembrar);
    setConferindo(false);
    if (!ok) return;
    setChave("");
    aoConectar?.();
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" onClick={() => void conectar(texto, lembrar)} className={primarioIA}><Sparkles size={14} aria-hidden="true" /> {t("ia.conectar")}</button>
        <label className="flex items-center gap-1.5 text-xs text-gray-700">
          <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} /> {t("ia.lembrar")}
        </label>
      </div>
      <details className="text-xs text-gray-700">
        <summary className={`w-fit cursor-pointer select-none rounded-md max-sm:py-3.5 ${foco}`}>{t("ia.jaTenhoChave")}</summary>
        <form className="mt-1 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void usar(); }}>
          <input
            type="password"
            autoComplete="off"
            value={chave}
            onChange={(e) => setChave(e.target.value)}
            aria-label={t("ia.chaveAria")}
            placeholder="sk-or-…"
            className="min-w-0 flex-1 rounded-md border bg-white px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button type="submit" disabled={!chave.trim() || conferindo} className={`rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-800 hover:bg-gray-50 disabled:opacity-50 ${foco}`}>
            {conferindo ? t("ia.conferindo") : t("ia.usarChave")}
          </button>
        </form>
      </details>
    </div>
  );
}
