"use client";

import type { CustoEtapa } from "@/lib/custos";
import { foco } from "@/lib/foco";
import { formatarBRL } from "@/lib/formato";
import { MAXIMO } from "@/lib/limitesNumericos";
import type { Cliente, EtapaData } from "@/lib/tipos";
import CampoNumero from "./CampoNumero";

/** Custo da hora usado na conta: do cargo ou próprio desta atividade. Recolhido, porque quase sempre vale o do cargo. */
export default function TaxaDaAtividade({ d, cliente, custo, alterar }: { d: EtapaData; cliente: Cliente; custo: CustoEtapa; alterar: (parcial: Partial<EtapaData>) => void }) {
  const cargo = cliente.cargos.find((c) => c.id === d.cargoId) ?? null;
  const proprio = d.custoHoraManual !== null;
  return (
    <details data-testid="taxa-da-atividade" className="text-xs text-gray-700">
      <summary className={`cursor-pointer select-none rounded-md ${foco}`}>
        Custo/hora:{" "}
        <output data-testid="taxa-atividade" data-origem={custo.origemCustoHora} className="font-medium tabular-nums text-gray-900">
          {proprio || cargo ? formatarBRL(custo.custoHora, "h") : "não definido"}
        </output>
        {proprio ? " · só nesta atividade" : cargo ? " · do cargo" : ""}
      </summary>
      <div className="mt-2 space-y-2">
        {cargo && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={proprio} onChange={(e) => alterar({ custoHoraManual: e.target.checked ? cargo.custoHora : null })} />
            Usar outro valor só nesta atividade
          </label>
        )}
        {(proprio || !cargo) && (
          <CampoNumero maximo={MAXIMO.custoHora} permiteVazio={!cargo} ariaLabel="Custo/hora desta atividade (R$)" valor={d.custoHoraManual} onChange={(n) => alterar({ custoHoraManual: n ?? (cargo ? 0 : null) })} />
        )}
      </div>
    </details>
  );
}
