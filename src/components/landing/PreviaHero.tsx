"use client";

import { ArrowDown, FileText } from "lucide-react";
import { useI18n } from "@/components/IdiomaProvider";
import { compararCenarios } from "@/lib/comparativo";
import { brl } from "@/lib/i18n/formato";
import { criarClienteDeModelo } from "@/lib/modelos";
import type { Cenario, ModoExecucao } from "@/lib/tipos";
import type { Chave } from "@/lib/i18n";

const horas = (h: number) => h.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

/** Três passos de cada cenário, com nomes abreviados; modos e números vêm do próprio modelo. */
const ATUAL: [string, Chave][] = [["x1", "previa.atual1"], ["x2", "previa.atual2"], ["x4", "previa.atual3"]];
const PROPOSTO: [string, Chave][] = [["x1", "previa.proposto1"], ["x2", "previa.proposto2"], ["x5", "previa.proposto3"]];
const MODO: Record<ModoExecucao, Chave> = { manual: "modo.curto.manual", sistema: "modo.curto.sistema", hibrida: "modo.curto.hibrida", automatica: "modo.curto.automatica" };

function Raia({ titulo, cenario, passos, destaque }: { titulo: string; cenario: Cenario; passos: [string, Chave][]; destaque?: boolean }) {
  const { t } = useI18n();
  return (
    <div className={`rounded-lg border p-3 ${destaque ? "border-blue-200 bg-blue-50" : "border-gray-200 bg-gray-50"}`}>
      <p className={`text-xs font-semibold ${destaque ? "text-blue-700" : "text-gray-700"}`}>{titulo}</p>
      <ol className="mt-2 grid grid-cols-3 gap-3">
        {passos.map(([id, nome], i) => (
          <li key={id} className="relative flex flex-col rounded-md border border-gray-200 bg-white p-2 shadow-sm">
            {i > 0 && <span aria-hidden="true" className="absolute -left-3 top-1/2 h-px w-3 bg-gray-400" />}
            <span className="text-xs font-medium leading-snug text-gray-900">{t(nome)}</span>
            <span className="mt-auto pt-1.5 text-micro text-gray-600">{t(MODO[cenario.nodes.find((n) => n.id === id)!.data.modo])}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function PreviaHero() {
  const { t, idioma } = useI18n();
  const cliente = criarClienteDeModelo("expedicao");
  const { atual, proposto } = cliente.fluxos[0];
  const c = compararCenarios(atual, proposto!, cliente);
  const porMes = (v: number) => brl(v, "mês", idioma);

  return (
    <figure data-testid="previa-hero" className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-lg">
      <figcaption className="mb-3 flex items-center justify-between gap-2 text-sm">
        <span className="font-semibold text-gray-900">{t("previa.titulo")}</span>
        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-micro font-medium text-gray-600">{t("previa.exemplo")}</span>
      </figcaption>
      <div className="space-y-2">
        <Raia titulo={t("previa.atual")} cenario={atual} passos={ATUAL} />
        <Raia titulo={t("previa.proposto")} cenario={proposto!} passos={PROPOSTO} destaque />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2">
        <div className="col-span-2 rounded-lg border border-economia-borda bg-economia-fundo p-3">
          <dt className="text-xs text-economia-escuro">{t("previa.economia")}</dt>
          <dd className="flex items-center gap-1.5 text-2xl font-semibold tabular-nums text-economia-escuro">
            <ArrowDown size={20} aria-hidden="true" />
            {porMes(c.resultadoLiquidoMensal)}
          </dd>
          <dd className="mt-1 text-xs tabular-nums text-gray-700">
            {t("previa.dePara", { de: porMes(c.atual.totalMensal), para: porMes(c.proposto.totalMensal) })}
          </dd>
        </div>
        <div className="rounded-lg border border-gray-200 p-3">
          <dt className="text-xs text-gray-600">{t("previa.horas")}</dt>
          <dd className="text-lg font-semibold tabular-nums text-gray-900">{horas(c.horasLiberadasMes)} {t("previa.hMes")}</dd>
        </div>
        <div className="rounded-lg border border-gray-200 p-3">
          <dt className="text-xs text-gray-600">{t("previa.entrega")}</dt>
          <dd className="flex items-center gap-1.5 text-lg font-semibold text-gray-900">
            <FileText size={16} aria-hidden="true" className="text-gray-500" /> {t("previa.relatorio")}
          </dd>
        </div>
      </dl>
    </figure>
  );
}
