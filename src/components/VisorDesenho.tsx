"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { limitarZoom } from "@/lib/zoom";

export const Compartilhado = createContext(false);
const origem = { x: 0, y: 0 };

export default function VisorDesenho({ children }: { children: ReactNode }) {
  const compartilhado = useContext(Compartilhado);
  const [zoom, definirZoom] = useState(100);
  const [posicao, mover] = useState(origem);
  const [cheia, expandir] = useState(false);
  const inicio = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => {
    if (!cheia) return;
    const sair = (e: KeyboardEvent) => { if (e.key === "Escape") expandir(false); };
    window.addEventListener("keydown", sair);
    return () => window.removeEventListener("keydown", sair);
  }, [cheia]);
  // A altura do visor segue a proporção do desenho: sem faixas vazias em cima e embaixo.
  const quadro = useRef<HTMLDivElement>(null);
  const [proporcao, definirProporcao] = useState<number | null>(null);
  useEffect(() => {
    const vb = quadro.current?.querySelector<SVGSVGElement>('svg[aria-label="Desenho do processo"]')?.viewBox.baseVal;
    if (vb && vb.width > 0 && vb.height > 0) definirProporcao(vb.width / vb.height);
  }, [children, compartilhado]);
  if (!compartilhado) return children;
  const ajustar = () => { definirZoom(100); mover(origem); };
  const botao = "min-h-11 min-w-11 rounded-lg border bg-white px-2 hover:bg-blue-50 disabled:opacity-50";
  return (
    <div className={cheia ? "fixed inset-0 z-50 flex flex-col bg-white p-3 print:static print:block print:p-0" : ""}>
      <div className="mb-2 flex flex-wrap items-center gap-1 text-sm text-blue-800 print:hidden">
        <button className={botao} title="Diminuir zoom" disabled={zoom === 25} onClick={() => definirZoom(limitarZoom(zoom - 25))}>-</button>
        <output className="w-12 text-center tabular-nums">{zoom}%</output>
        <button className={botao} title="Aumentar zoom" disabled={zoom === 800} onClick={() => definirZoom(limitarZoom(zoom + 25))}>+</button>
        <button className={botao} onClick={ajustar}>Ajustar</button>
        <button className={botao} aria-pressed={cheia} onClick={() => { ajustar(); expandir(!cheia); }}>{cheia ? "Sair da tela cheia" : "Tela cheia"}</button>
      </div>
      <div ref={quadro} style={cheia || !proporcao ? undefined : { aspectRatio: proporcao }}
        className={`visor relative cursor-grab touch-none select-none overflow-hidden rounded-lg border bg-gray-50 active:cursor-grabbing print:!aspect-auto print:h-auto print:max-h-none print:min-h-0 print:overflow-visible print:border-0 ${cheia ? "min-h-0 flex-1" : proporcao ? `max-h-[80dvh] w-full ${zoom > 100 ? "min-h-[120px]" : ""}` : "h-[min(55dvh,480px)]"}`}
        onPointerDown={e => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          inicio.current = { id: e.pointerId, x: e.clientX - posicao.x, y: e.clientY - posicao.y };
        }}
        onPointerMove={e => {
          const p = inicio.current;
          if (p?.id === e.pointerId) mover({ x: e.clientX - p.x, y: e.clientY - p.y });
        }}
        onLostPointerCapture={() => { inicio.current = null; }}>
        <div className="h-full print:h-auto print:!transform-none" style={{ transform: `translate(${posicao.x}px, ${posicao.y}px) scale(${zoom / 100})` }}>{children}</div>
      </div>
    </div>
  );
}
