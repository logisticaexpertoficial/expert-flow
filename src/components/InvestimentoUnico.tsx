"use client";

import { useBlueprint } from "@/lib/store";
import type { Cliente, Fluxo } from "@/lib/tipos";
import { MAXIMO } from "@/lib/limitesNumericos";
import CampoNumero from "./CampoNumero";
import { useI18n } from "./IdiomaProvider";

/** Campo opcional (só na tela) para informar o investimento de implantação; alimenta o retorno do Comparativo. */
export default function InvestimentoUnico({ cliente, fluxo }: { cliente: Cliente; fluxo: Fluxo }) {
  const atualizarFluxo = useBlueprint((s) => s.atualizarFluxo);
  const { t } = useI18n();
  if (!fluxo.proposto) return null;
  return (
    <label data-testid="investimento-campo" className="mb-4 flex flex-wrap items-center gap-2 text-sm text-gray-700">
      <span>{t("investimento.rotulo")} ({t("comum.opcional")})</span>
      <span className="relative inline-block w-40">
        <span aria-hidden="true" className="pointer-events-none absolute left-2 top-1/2 z-10 -translate-y-1/2 text-gray-500">R$</span>
        <CampoNumero
          maximo={MAXIMO.investimento}
          valor={fluxo.investimentoUnico ?? null}
          permiteVazio
          placeholder={t("investimento.naoInformado")}
          ariaLabel={t("investimento.aria")}
          data-testid="investimento-valor"
          className="pl-8 text-right tabular-nums"
          onChange={(n) =>
            atualizarFluxo(cliente.id, fluxo.id, (f) => {
              const copia = { ...f };
              if (n !== null && n > 0) copia.investimentoUnico = n;
              else delete copia.investimentoUnico;
              return copia;
            })
          }
        />
      </span>
    </label>
  );
}
