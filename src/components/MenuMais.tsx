"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MoreHorizontal, type LucideIcon } from "lucide-react";

// B8/A7 — Menu "⋯" para ações destrutivas (excluir) fora da linha principal de ícones.
// O menu fica no próprio DOM (cliques "dentro" continuam dentro de quem o contém) e usa
// position: fixed, para não ser cortado por listas com rolagem.

export type ItemMenuMais = { rotulo: string; icone?: LucideIcon; onClick: () => void; perigo?: boolean };

export default function MenuMais({
  rotulo,
  itens,
  testId,
  tamanho = 16,
  className = "",
  classeBotao = "rounded-md p-1 text-gray-600 hover:bg-gray-100 hover:text-gray-900",
}: {
  /** Nome acessível do botão (ex.: "Mais ações do fluxo X"). */
  rotulo: string;
  itens: ItemMenuMais[];
  testId?: string;
  tamanho?: number;
  className?: string;
  classeBotao?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (!aberto || !botao.current) return;
    const r = botao.current.getBoundingClientRect();
    setPos({ top: r.bottom + 4, right: Math.max(4, window.innerWidth - r.right) });
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => !raiz.current?.contains(e.target as Node) && setAberto(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setAberto(false);
      botao.current?.focus();
    };
    const rolar = (e: Event) => !raiz.current?.contains(e.target as Node) && setAberto(false);
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc, true);
    window.addEventListener("scroll", rolar, true);
    window.addEventListener("resize", () => setAberto(false), { once: true });
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", esc, true);
      window.removeEventListener("scroll", rolar, true);
    };
  }, [aberto]);

  return (
    <div ref={raiz} className={`relative ${className}`}>
      <button
        ref={botao}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setAberto((a) => !a);
        }}
        aria-haspopup="menu"
        aria-expanded={aberto}
        data-testid={testId}
        title={rotulo}
        aria-label={rotulo}
        className={`${classeBotao} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500`}
      >
        <MoreHorizontal size={tamanho} aria-hidden="true" />
      </button>
      {aberto && pos && (
        <div
          role="menu"
          aria-label={rotulo}
          style={{ position: "fixed", top: pos.top, right: pos.right }}
          className="z-[60] w-48 rounded-md border border-gray-200 bg-white py-1 text-left shadow-lg"
        >
          {itens.map((it, i) => {
            const Icone = it.icone;
            return (
              <button
                key={it.rotulo}
                type="button"
                role="menuitem"
                autoFocus={i === 0}
                onClick={(e) => {
                  e.stopPropagation();
                  setAberto(false);
                  it.onClick();
                }}
                className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${it.perigo ? "text-red-700 hover:bg-red-50 focus:bg-red-50" : "text-gray-700 hover:bg-gray-100 focus:bg-gray-100"}`}
              >
                {Icone && <Icone size={14} aria-hidden="true" />} {it.rotulo}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
