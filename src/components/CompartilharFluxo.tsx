"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { Send } from "lucide-react";
import type { Cliente, Fluxo } from "@/lib/tipos";

const carregar = () => import("./CompartilharDialog");
const Dialogo = dynamic(carregar, { ssr: false, loading: () => <span role="status" className="absolute right-0 top-full z-50 rounded-md bg-white p-2 text-xs shadow">Abrindo…</span> });

export default function CompartilharFluxo({ cliente, fluxo, classeBotao }: { cliente: Cliente; fluxo: Fluxo; classeBotao: string }) {
  const [aberto, setAberto] = useState(false);
  const fechar = useCallback(() => setAberto(false), []);
  return <div className="relative">
    <button aria-expanded={aberto} aria-label="Entregar ao cliente"
      title="Entregar ao cliente: relatório em PDF, link ou arquivo só-leitura (sem login)"
      onMouseEnter={() => { void carregar(); }} onFocus={() => { void carregar(); }}
      onClick={() => setAberto((v) => !v)} className={classeBotao}>
      <Send size={15} aria-hidden="true" /> <span className="sm:max-xl:sr-only">Entregar</span>
    </button>
    {aberto && <Dialogo cliente={cliente} fluxo={fluxo} fechar={fechar} />}
  </div>;
}
