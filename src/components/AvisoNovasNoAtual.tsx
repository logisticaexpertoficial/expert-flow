"use client";

import { plural } from "@/lib/formato";
import { dispensarNovas, incluirNovasNoProposto, novasSoNoAtual } from "@/lib/novasNoAtual";
import { useBlueprint } from "@/lib/store";
import type { Cliente, Fluxo } from "@/lib/tipos";
import { useI18n } from "./IdiomaProvider";

/** Pergunta o que fazer com atividades criadas no Atual depois do Proposto, antes que virem economia falsa. */
export default function AvisoNovasNoAtual({ cliente, fluxo }: { cliente: Cliente; fluxo: Fluxo }) {
  const { t } = useI18n();
  const atualizarFluxo = useBlueprint((s) => s.atualizarFluxo);
  const novas = novasSoNoAtual(fluxo);
  if (!novas.length) return null;
  const uma = novas.length === 1;
  const botao = "rounded-md border px-3 py-1.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";
  return (
    <section role="status" data-testid="aviso-novas-no-atual" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="font-medium">
        {plural(novas.length, t("novas.foiCriada"), t("novas.foramCriadas"))} {t("novas.depois")} {uma ? t("novas.elaConta") : t("novas.elasContam")}
      </p>
      <p className="mt-1 break-words [overflow-wrap:anywhere]">{novas.map((n) => n.data.label).join(" · ")}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => atualizarFluxo(cliente.id, fluxo.id, incluirNovasNoProposto)} className={`${botao} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`}>
          {t("novas.incluir")}
        </button>
        <button type="button" onClick={() => atualizarFluxo(cliente.id, fluxo.id, dispensarNovas)} className={`${botao} border-gray-300 bg-white text-gray-800 hover:bg-gray-50`}>
          {uma ? t("novas.elaDeixa") : t("novas.elasDeixam")}
        </button>
      </div>
    </section>
  );
}
