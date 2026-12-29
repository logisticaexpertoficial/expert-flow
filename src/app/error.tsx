"use client";

import { useState } from "react";
import { baixarJSON } from "@/lib/download";
import { dadosDeResgate } from "@/lib/storage";
import { useI18n } from "@/components/IdiomaProvider";

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  const { t } = useI18n();
  const [falha, setFalha] = useState(false);
  async function exportar() {
    setFalha(false);
    try {
      baixarJSON("expert-flow-resgate.json", await dadosDeResgate());
    } catch {
      setFalha(true);
    }
  }
  return (
    <main id="conteudo-principal" tabIndex={-1} className="mx-auto max-w-xl space-y-5 px-6 py-16 text-gray-900">
      <h1 className="text-xl font-semibold">{t("erroPagina.titulo")}</h1>
      <p>{t("erroPagina.texto")}</p>
      <div className="flex flex-wrap gap-4">
        <button className="rounded-md bg-blue-600 px-3 py-2 text-white" onClick={reset}>{t("erroPagina.tentar")}</button>
        <button className="underline" onClick={() => window.location.reload()}>{t("erroPagina.recarregar")}</button>
        <button className="underline" onClick={exportar}>{t("erroPagina.exportar")}</button>
      </div>
      {falha && <p role="alert">{t("erroPagina.falha")}</p>}
    </main>
  );
}
