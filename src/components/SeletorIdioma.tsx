"use client";

import { useI18n } from "./IdiomaProvider";
import { foco } from "@/lib/foco";
import type { Idioma } from "@/lib/i18n";

const OPCOES: { id: Idioma; texto: string; testId: string; nome: string }[] = [
  { id: "pt-BR", texto: "PT", testId: "idioma-pt", nome: "Português (PT)" },
  { id: "en", texto: "EN", testId: "idioma-en", nome: "English (EN)" },
];

export default function SeletorIdioma({ className = "" }: { className?: string }) {
  const { idioma, t, definirIdioma } = useI18n();
  return (
    <div role="group" aria-label={t("idioma.grupo")} data-testid="seletor-idioma" className={`inline-flex shrink-0 overflow-hidden rounded-md border border-gray-300 bg-white print:hidden ${className}`}>
      {OPCOES.map((o) => (
        <button
          key={o.id}
          type="button"
          lang={o.id}
          data-testid={o.testId}
          aria-label={o.nome}
          aria-pressed={idioma === o.id}
          onClick={() => definirIdioma(o.id)}
          className={`min-h-8 w-8 text-xs font-semibold max-md:min-h-11 ${foco} ${idioma === o.id ? "bg-blue-600 text-white" : "text-gray-700 hover:bg-gray-100"}`}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}
