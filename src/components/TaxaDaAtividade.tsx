"use client";

import type { CustoEtapa } from "@/lib/custos";
import { foco } from "@/lib/foco";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { useI18n } from "./IdiomaProvider";
import { MAXIMO } from "@/lib/limitesNumericos";
import type { Cliente, EtapaData } from "@/lib/tipos";
import CampoNumero from "./CampoNumero";

/** Custo da hora usado na conta: do cargo ou próprio desta atividade. Recolhido, porque quase sempre vale o do cargo. */
export default function TaxaDaAtividade({ d, cliente, custo, alterar }: { d: EtapaData; cliente: Cliente; custo: CustoEtapa; alterar: (parcial: Partial<EtapaData>) => void }) {
  const { t } = useI18n();
  const cargo = cliente.cargos.find((c) => c.id === d.cargoId) ?? null;
  const proprio = d.custoHoraManual !== null;
  return (
    <details data-testid="taxa-da-atividade" className="text-xs text-gray-700">
      <summary className={`cursor-pointer select-none rounded-md ${foco}`}>
        {t("taxa.custoHora")}:{" "}
        <output data-testid="taxa-atividade" data-origem={custo.origemCustoHora} className="font-medium tabular-nums text-gray-900">
          {proprio || cargo ? formatarBRL(custo.custoHora, "h") : t("taxa.naoDefinido")}
        </output>
        {proprio ? ` · ${t("taxa.soNesta")}` : cargo ? ` · ${t("taxa.doCargo")}` : ""}
      </summary>
      <div className="mt-2 space-y-2">
        {cargo && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={proprio} onChange={(e) => alterar({ custoHoraManual: e.target.checked ? cargo.custoHora : null })} />
            {t("taxa.usarOutro")}
          </label>
        )}
        {(proprio || !cargo) && (
          <CampoNumero maximo={MAXIMO.custoHora} permiteVazio={!cargo} ariaLabel={t("taxa.desta")} valor={d.custoHoraManual} onChange={(n) => alterar({ custoHoraManual: n ?? (cargo ? 0 : null) })} />
        )}
      </div>
    </details>
  );
}
