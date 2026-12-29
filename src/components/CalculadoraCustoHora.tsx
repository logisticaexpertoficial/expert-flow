"use client";

import { useId, useState } from "react";
import { calcularCustoHora } from "@/lib/custoHora";
import { foco } from "@/lib/foco";
import { formatarBRL } from "@/lib/formato";
import { lerCampo, MAXIMO } from "@/lib/limitesNumericos";
import { useI18n } from "./IdiomaProvider";

const CAMPOS = [
  { id: "salario", rotulo: "calculadora.salario", maximo: MAXIMO.salarioMensal },
  { id: "encargos", rotulo: "calculadora.encargos", maximo: MAXIMO.encargosPercentual },
  { id: "horas", rotulo: "calculadora.horas", maximo: MAXIMO.horasPorMes },
] as const;

export default function CalculadoraCustoHora({ aplicar }: { aplicar: (valor: number) => void }) {
  const { t } = useI18n();
  const base = useId();
  const [textos, setTextos] = useState({ salario: "", encargos: "0", horas: "220" });
  const lidos = CAMPOS.map((c) => {
    const l = lerCampo(textos[c.id], c.maximo);
    return { ...c, rotulo: t(c.rotulo), valor: l.valor, erro: l.erro ?? (c.id === "horas" && l.valor === 0 ? t("calculadora.maiorQueZero") : null) };
  });
  const erros = lidos.filter((l) => l.erro);
  const bruto = erros.length ? null : calcularCustoHora(lidos[0].valor, lidos[1].valor, lidos[2].valor);
  const acima = bruto !== null && bruto > MAXIMO.custoHora;
  // Teste de 23/12: o campo recebia 27,0454545455; aplica em centavos, o mesmo valor que a tela mostra.
  const custo = acima || bruto === null ? null : Math.round(bruto * 100) / 100;
  return <details className="col-span-2 text-xs max-sm:order-2 text-gray-500">
    <summary className="w-fit cursor-pointer rounded-md focus-visible:ring-2 focus-visible:ring-blue-500">{t("calculadora.titulo")}</summary>
    <div className="mt-3 grid grid-cols-3 gap-3 rounded-md bg-gray-50 p-3 text-gray-700 max-sm:grid-cols-1">
      {lidos.map((c) => (
        <label key={c.id} className="flex min-w-0 flex-col justify-between break-words [hyphens:none]">
          {c.rotulo}
          <input autoComplete="off"
            inputMode="decimal"
            value={textos[c.id]}
            maxLength={20}
            onChange={(e) => setTextos((atual) => ({ ...atual, [c.id]: e.target.value }))}
            aria-label={c.rotulo}
            aria-invalid={c.erro ? true : undefined}
            aria-describedby={c.erro ? `${base}-${c.id}` : undefined}
            className={`mt-1 w-full rounded-md border bg-white px-2 py-1 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 ${c.erro ? "border-red-500" : ""}`}
          />
        </label>
      ))}
      {erros.length > 0 && (
        <ul role="alert" className="col-span-full space-y-0.5 text-red-700">
          {erros.map((c) => <li key={c.id} id={`${base}-${c.id}`}>{c.rotulo}: {c.erro!.charAt(0).toLowerCase() + c.erro!.slice(1)}.</li>)}
        </ul>
      )}
      <div className="col-span-full flex items-center justify-between gap-3">
        <span aria-live="polite" className={custo === null ? "text-gray-600" : "font-semibold tabular-nums text-gray-900"}>
          {custo !== null ? formatarBRL(custo, "h") : acima ? t("calculadora.acima") : erros.length ? "" : t("calculadora.informe")}
        </span>
        <button type="button" disabled={custo === null} onClick={() => { if (custo !== null) aplicar(custo); }} className={`rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40 ${foco}`}>{t("calculadora.aplicar")}</button>
      </div>
    </div>
  </details>;
}
