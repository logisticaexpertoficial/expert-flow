"use client";

import { brl as formatarBRL } from "@/lib/i18n/formato";
import { useI18n } from "./IdiomaProvider";
import { graficoCapa, proporcao } from "@/lib/graficoCapa";
import type { ResumoCenario } from "@/lib/custos";

// Barras horizontais em SVG puro (imprime nítido no PDF, sem biblioteca de gráficos).
const LARGURA = 640;
const ROTULO = 90;
const VALOR = 120;
const ALTURA_BARRA = 16;
const ESPACO = 6;
const GRUPO = 2 * ALTURA_BARRA + ESPACO + 18;

export default function GraficoCapa({ atual, proposto }: { atual: ResumoCenario; proposto: ResumoCenario | null }) {
  const { t } = useI18n();
  const g = graficoCapa(atual, proposto);
  const util = LARGURA - ROTULO - VALOR;
  const altura = g.barras.length * GRUPO;
  return (
    <figure data-testid="capa-grafico" className="mt-10 print:mt-5">
      <figcaption className="mb-2 flex items-center gap-4 text-xs text-slate-500">
        <span className="font-semibold uppercase tracking-wider">{t("grafico.custoMensal")}</span>
        <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-md bg-slate-400" /> {t("comum.atual")}</span>
        {g.temProposto && <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-md bg-blue-600" /> {t("comum.proposto")}</span>}
      </figcaption>
      <svg viewBox={`0 0 ${LARGURA} ${altura}`} width="100%" role="img" aria-label={`${t("grafico.custoMensal")} ${t("comum.atual")}${g.temProposto ? ` × ${t("comum.proposto")}` : ""}: ${g.barras.map((b) => `${b.rotulo} ${formatarBRL(b.atual)}${b.proposto !== null ? ` → ${formatarBRL(b.proposto)}` : ""}`).join("; ")}`}>
        {g.barras.map((b, i) => {
          const y = i * GRUPO;
          const linhas = [{ v: b.atual, cor: "#94a3b8", cen: "atual" }, ...(b.proposto !== null ? [{ v: b.proposto, cor: "#2563eb", cen: "proposto" }] : [])];
          return (
            <g key={b.chave} data-barra={b.chave}>
              <text x={0} y={y + ALTURA_BARRA + 2} fontSize="13" fill="#334155" fontWeight={b.chave === "total" ? 600 : 400}>{b.rotulo}</text>
              {linhas.map((l, j) => {
                const yy = y + j * (ALTURA_BARRA + ESPACO);
                const w = proporcao(l.v, g.maximo) * util;
                return (
                  <g key={l.cen}>
                    <rect x={ROTULO} y={yy} width={util} height={ALTURA_BARRA} rx={3} fill="#f1f5f9" />
                    {w > 0 && <rect data-cenario={l.cen} x={ROTULO} y={yy} width={w} height={ALTURA_BARRA} rx={3} fill={l.cor} />}
                    <text x={LARGURA} y={yy + ALTURA_BARRA - 3} fontSize="12" textAnchor="end" fill="#334155" style={{ fontVariantNumeric: "tabular-nums" }}>{formatarBRL(l.v)}</text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
      {g.incompleto && <p className="mt-1 text-xs text-amber-800">{t("grafico.incompleto")}</p>}
    </figure>
  );
}
