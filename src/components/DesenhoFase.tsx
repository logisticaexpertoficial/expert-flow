"use client";

import { useState } from "react";
import { useReactFlow, Panel } from "reactflow";

import { useBlueprint } from "@/lib/store";
import { criarElemento } from "@/lib/elementos";
import { adicionarRaiaDesenhada, retanguloRaia } from "@/lib/raias";
import type { Cenario } from "@/lib/tipos";
import { useI18n } from "./IdiomaProvider";

export default function DesenhoFase({
  cenario,
  cancelar,
  criarVazia,
  selecionarRaia,
}: {
  cenario: Cenario;
  cancelar: () => void;
  criarVazia: () => void;
  selecionarRaia: (id: string) => void;
}) {
  const { t } = useI18n();
  const { screenToFlowPosition } = useReactFlow();
  const atualizarCenario = useBlueprint((s) => s.atualizarCenarioAberto);
  /** Retângulo fantasma em px da tela, relativo à área do desenho (início e ponto atual do arrasto). */
  const [fantasma, setFantasma] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  /** Soltou o arrasto da ferramenta: cria a raia no retângulo desenhado; nenhum quadro se mexe. */
  const concluirDesenho = (f: { x0: number; y0: number; x1: number; y1: number }, origem: DOMRect) => {
    setFantasma(null);
    // Clique sem arrastar (< 8 px): não cria nada; a ferramenta continua ativa.
    if (Math.abs(f.x1 - f.x0) < 8 && Math.abs(f.y1 - f.y0) < 8) return;
    const a = screenToFlowPosition({ x: origem.left + f.x0, y: origem.top + f.y0 });
    const b = screenToFlowPosition({ x: origem.left + f.x1, y: origem.top + f.y1 });
    const raia = criarElemento("raia", { x: 0, y: 0 }, cenario);
    atualizarCenario((c) => adicionarRaiaDesenhada(c, raia, retanguloRaia(a, b)));
    selecionarRaia(raia.id);
  };
  return (
    <>
      {/* Camada da ferramenta: acima dos nós, abaixo dos painéis (z 4 < 5). Não toca nos quadros. */}
      <div
        data-testid="camada-desenhar-raia"
        className="absolute inset-0 z-[4] cursor-crosshair touch-none"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          const r = e.currentTarget.getBoundingClientRect();
          const x = e.clientX - r.left,
            y = e.clientY - r.top;
          setFantasma({ x0: x, y0: y, x1: x, y1: y });
        }}
        onPointerMove={(e) => {
          if (!fantasma) return;
          const r = e.currentTarget.getBoundingClientRect();
          setFantasma({ ...fantasma, x1: e.clientX - r.left, y1: e.clientY - r.top });
        }}
        onPointerUp={(e) => {
          if (!fantasma) return;
          const r = e.currentTarget.getBoundingClientRect();
          concluirDesenho({ ...fantasma, x1: e.clientX - r.left, y1: e.clientY - r.top }, r);
        }}
        onPointerCancel={() => setFantasma(null)}
      >
        {fantasma && (
          <div
            data-testid="fantasma-raia"
            className="pointer-events-none absolute rounded-md border-2 border-dashed border-blue-600 bg-blue-500/10"
            style={{
              left: Math.min(fantasma.x0, fantasma.x1),
              top: Math.min(fantasma.y0, fantasma.y1),
              width: Math.abs(fantasma.x1 - fantasma.x0),
              height: Math.abs(fantasma.y1 - fantasma.y0),
            }}
          />
        )}
      </div>
      <Panel position="top-center">
        <p
          data-testid="dica-desenhar-raia"
          className="flex items-center gap-2 rounded-md border border-blue-200 bg-white/95 px-2 py-1 text-xs text-blue-900 shadow-sm"
        >
          {t("fase.arraste")}
          <button
            onClick={criarVazia}
            className="rounded-md border border-blue-300 bg-white px-2 py-1 font-medium hover:bg-blue-50"
          >
            {t("fase.criarVazia")}
          </button>
          <button onClick={cancelar} className="rounded-md px-1 text-blue-700 hover:bg-blue-50">
            {t("comum.cancelar")}
          </button>
        </p>
      </Panel>
    </>
  );
}
