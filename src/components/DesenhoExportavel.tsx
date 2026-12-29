"use client";

import VisorDesenho from "./VisorDesenho";
import { useRef, useState, type ReactNode } from "react";
import { baixarPng, baixarSvg, nomeImagem } from "@/lib/exportarDesenho";
import { SELETOR_DESENHO } from "@/lib/seletorDesenho";
import { useI18n } from "./IdiomaProvider";

/** Envolve o desenho do fluxo com "Baixar SVG / PNG" (fora da impressão). */
export default function DesenhoExportavel({ nome, cenario, children }: { nome: string; cenario: "atual" | "proposto"; children: ReactNode }) {
  const { t } = useI18n();
  const caixa = useRef<HTMLDivElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const svg = () => caixa.current?.querySelector<SVGSVGElement>(SELETOR_DESENHO) ?? null;
  const botao = "rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500";
  return (
    <div ref={caixa}>
      <div className="mb-2 flex items-center justify-end gap-2 print:hidden" data-testid={`exportar-${cenario}`}>
        {erro && <span role="alert" className="mr-auto text-xs text-red-700">{erro}</span>}
        <button type="button" className={botao} onClick={() => { setErro(null); const s = svg(); if (s) baixarSvg(s, nomeImagem(nome, cenario, "svg")); }}>
          {t("desenho.baixarSvg")}
        </button>
        <button
          type="button"
          className={botao}
          onClick={async () => {
            setErro(null);
            const s = svg();
            if (!s) return;
            try { await baixarPng(s, nomeImagem(nome, cenario, "png")); } catch (e) { setErro(e instanceof Error ? e.message : t("desenho.falhaPng")); }
          }}
        >
          {t("desenho.baixarPng")}
        </button>
      </div>
      <VisorDesenho rotulo={cenario === "proposto" ? t("desenho.fluxoProposto") : t("desenho.fluxoAtual")}>{children}</VisorDesenho>
    </div>
  );
}
