"use client";

import { plural } from "@/lib/formato";
import type { Problema } from "@/lib/checarFluxo";
import { useI18n } from "./IdiomaProvider";

/** "Checar fluxo": lista de problemas do desenho; cada item com elemento leva até ele. */
export default function PainelProblemas({ problemas, irPara }: { problemas: Problema[]; irPara: (elementoId: string) => void }) {
  const { t } = useI18n();
  if (!problemas.length) return null;
  const graves = problemas.filter((p) => p.gravidade === "erro").length;
  return (
    <details data-testid="checar-fluxo" className="nowheel relative text-xs text-gray-600">
      <summary className={`flex cursor-pointer items-center select-none rounded-full px-2.5 py-0.5 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 ${graves > 0 ? "bg-amber-100 text-amber-900" : "bg-gray-100 text-gray-800"}`}>
        {/* Auditoria N18: pendência comum de fluxo novo (tempo, cargo) é um convite a revisar, não um alarme; só erro grave usa o aviso. */}
        {graves > 0 ? "⚠ " : ""}
        {graves > 0 ? plural(problemas.length, t("checar.problema"), t("checar.problemas")) : plural(problemas.length, t("checar.ponto"), t("checar.pontos"))}
        {graves > 0 && <span className="ml-1 font-semibold text-red-700">({graves} {graves > 1 ? t("checar.graves") : t("checar.grave")})</span>}
      </summary>
      <ul className="absolute bottom-full right-0 z-30 mb-2 max-h-56 w-80 max-w-[85vw] space-y-1.5 overflow-auto rounded-md border bg-white p-3 shadow-lg">
        {problemas.map((p, i) => (
          <li key={i} className={p.gravidade === "erro" ? "text-red-800" : undefined}>
            {p.elementoId ? (
              <button
                type="button"
                className="text-left underline decoration-dotted underline-offset-2 hover:text-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500"
                title={t("checar.selecionar")}
                onClick={() => irPara(p.elementoId!)}
              >
                {p.texto}
              </button>
            ) : (
              p.texto
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
