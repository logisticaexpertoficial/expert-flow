"use client";

import { useId, useState } from "react";
import { useI18n } from "./IdiomaProvider";

/**
 * B4 — Texto longo vira ⓘ: passa o mouse (title) ou toca/clica para abrir a nota; sai do foco, fecha.
 * O nome acessível diz do que é a dica; o texto completo fica no title e na nota aberta.
 */
export default function Dica({
  texto,
  assunto,
  testid,
  lado = "esquerda",
}: {
  texto: string;
  assunto: string;
  testid?: string;
  /** De que lado a nota se alinha ao ⓘ (direita = ⓘ perto da borda direita do painel). */
  lado?: "esquerda" | "direita";
}) {
  const { t } = useI18n();
  const [aberta, setAberta] = useState(false);
  const id = useId();
  return (
    <span className="relative inline-flex align-middle">
      <button
        type="button"
        data-testid={testid}
        aria-label={`${t("comum.sobre")} ${assunto}`}
        title={texto}
        aria-expanded={aberta}
        aria-controls={aberta ? id : undefined}
        onClick={(e) => {
          e.stopPropagation();
          setAberta((a) => !a);
        }}
        onBlur={() => setAberta(false)}
        onKeyDown={(e) => e.key === "Escape" && aberta && (e.stopPropagation(), setAberta(false))}
        className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full text-xs leading-none text-gray-500 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        ⓘ
      </button>
      {aberta && (
        <span
          id={id}
          role="note"
          className={`absolute top-5 z-30 w-64 max-w-[calc(100vw-3rem)] whitespace-pre-line rounded-md border border-gray-200 bg-white p-2 text-xs font-normal normal-case leading-snug tracking-normal text-gray-700 shadow-lg ${lado === "direita" ? "right-0" : "left-0"}`}
        >
          {texto}
        </span>
      )}
    </span>
  );
}
