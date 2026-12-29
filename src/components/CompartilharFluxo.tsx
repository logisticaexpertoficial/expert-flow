"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { Send } from "lucide-react";
import type { Cliente, Fluxo } from "@/lib/tipos";
import { T, useI18n } from "./IdiomaProvider";

const carregar = () => import("./CompartilharDialog");
const Dialogo = dynamic(carregar, { ssr: false, loading: () => <span role="status" className="absolute right-0 top-full z-50 rounded-md bg-white p-2 text-xs shadow"><T k="comum.abrindo" /></span> });

export default function CompartilharFluxo({ cliente, fluxo, classeBotao }: { cliente: Cliente; fluxo: Fluxo; classeBotao: string }) {
  const { t } = useI18n();
  const [aberto, setAberto] = useState(false);
  const fechar = useCallback(() => setAberto(false), []);
  return <div className="relative">
    <button aria-expanded={aberto} aria-label={t("entregar.titulo")}
      title={t("entregar.botaoDica")}
      onMouseEnter={() => { void carregar(); }} onFocus={() => { void carregar(); }}
      onClick={() => setAberto((v) => !v)} className={classeBotao}>
      <Send size={15} aria-hidden="true" /> <span className="sm:max-xl:sr-only">{t("entregar.botao")}</span>
    </button>
    {aberto && <Dialogo cliente={cliente} fluxo={fluxo} fechar={fechar} />}
  </div>;
}
