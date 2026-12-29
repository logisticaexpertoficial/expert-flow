"use client";

import { useState } from "react";
import { baixarJSON } from "@/lib/download";
import { dadosDeResgate } from "@/lib/storage";

export default function Erro({ reset }: { error: Error; reset: () => void }) {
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
      <h1 className="text-xl font-semibold">Não foi possível exibir esta página</h1>
      <p>Tente novamente. Antes de recarregar, você pode baixar os dados salvos neste navegador para resgate.</p>
      <div className="flex flex-wrap gap-4">
        <button className="rounded-md bg-blue-600 px-3 py-2 text-white" onClick={reset}>Tentar novamente</button>
        <button className="underline" onClick={() => window.location.reload()}>Recarregar página</button>
        <button className="underline" onClick={exportar}>Exportar dados brutos</button>
      </div>
      {falha && <p role="alert">Não foi possível exportar os dados. Mantenha os dados deste navegador e tente novamente.</p>}
    </main>
  );
}
