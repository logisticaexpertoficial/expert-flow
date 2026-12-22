"use client";

import { useState } from "react";
import { calcularCustoHora } from "@/lib/custoHora";
import { formatarBRL, lerNumero } from "@/lib/formato";


export default function CalculadoraCustoHora({ aplicar }: { aplicar: (valor: number) => void }) {
  const [salario, setSalario] = useState("");
  const [encargos, setEncargos] = useState("0");
  const [horas, setHoras] = useState("220");
  const custo = calcularCustoHora(lerNumero(salario), lerNumero(encargos), lerNumero(horas));
  return <details className="col-span-2 text-xs max-sm:order-2 text-gray-500">
    <summary className="w-fit cursor-pointer rounded-md focus-visible:ring-2 focus-visible:ring-blue-500">Calcular a partir do salário</summary>
    <div className="mt-3 grid gap-3 rounded-md bg-gray-50 p-3 grid-cols-3">
      <label>Salário mensal (R$)<input inputMode="decimal" value={salario} onChange={(e) => setSalario(e.target.value)} aria-label="Salário mensal (R$)" className="mt-1 w-full rounded-md border px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></label>
      <label>Encargos/benefícios (%)<input inputMode="decimal" value={encargos} onChange={(e) => setEncargos(e.target.value)} aria-label="Encargos/benefícios (%)" className="mt-1 w-full rounded-md border px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></label>
      <label>Horas/mês<input inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)} aria-label="Horas/mês" className="mt-1 w-full rounded-md border px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></label>
      <div className="col-span-3 flex items-center justify-between gap-3">
        <span aria-live="polite" className="font-semibold tabular-nums text-gray-900">{custo === null ? "Informe valores válidos e horas maiores que zero." : `${formatarBRL(custo, "h")}`}</span>
        <button disabled={custo === null} onClick={() => { if (custo !== null) aplicar(custo); }} className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-blue-500">Aplicar</button>
      </div>
    </div>
  </details>;
}
