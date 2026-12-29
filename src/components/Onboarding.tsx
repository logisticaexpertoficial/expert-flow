"use client";

import { Check } from "lucide-react";
import { plural } from "@/lib/formato";
import { estadoOnboarding } from "@/lib/onboarding";
import { useBlueprint } from "@/lib/store";
import { useI18n } from "./IdiomaProvider";

export default function Onboarding({ estado, dispensar }: {
  estado: ReturnType<typeof estadoOnboarding>;
  dispensar: () => void;
}) {
  const { t } = useI18n();
  const selecionar = useBlueprint((s) => s.selecionar);
  if (!estado.visivel) return null;
  const passos = [
    { texto: t("sidebar.cadastrarCargos"), cadastro: "gente" },
    { texto: t("onboarding.sistemas"), cadastro: "sistemas" },
    { texto: t("onboarding.fluxo"), cadastro: null },
  ] as const;

  return (
    <section aria-label={t("onboarding.titulo")} data-testid="onboarding" className="shrink-0 border-b border-blue-100 bg-blue-50/50 px-6 py-3 print:hidden">
      <div className="mb-2 flex items-center gap-3 text-xs">
        <h2 className="font-semibold text-gray-700">{t("onboarding.titulo")}</h2>
        <span className="tabular-nums text-gray-500">{plural(estado.concluidos, t("onboarding.passo"), t("onboarding.passos"))} {t("onboarding.de3")}</span>
        <button onClick={dispensar} className="ml-auto rounded-md text-gray-500 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">{t("onboarding.dispensar")}</button>
      </div>
      <ol className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {passos.map((passo, i) => (
          <li key={passo.texto}>
            <button onClick={() => selecionar({ cadastro: passo.cadastro, ...(passo.cadastro === null ? { visao: "desenho" as const, etapaSelecionadaId: null } : {}) })}
              title={estado.passos[i] ? t("onboarding.concluido") : passo.cadastro === null ? t("onboarding.dicaFluxo") : undefined}
              className="flex items-center gap-2 rounded-md text-sm text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
              <span className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${estado.passos[i] ? "bg-emerald-100 text-economia" : "border border-blue-200 bg-white"}`}>
                {estado.passos[i] ? <Check size={13} aria-hidden="true" /> : i + 1}
              </span>
              <span className="sr-only">{`${estado.passos[i] ? t("onboarding.concluido") : t("onboarding.pendente")}: `}</span>
              {passo.texto}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
