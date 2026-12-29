"use client";

import type { ReactNode } from "react";
import type { Comparativo } from "@/lib/comparativo";
import type { Cliente, Fluxo } from "@/lib/tipos";
import { formatarPercentual } from "@/lib/formato";
import { brl } from "@/lib/i18n/formato";
import {
  dadosComposicaoCustos, dadosCustoPorFase, dadosPayback, dadosPonteEconomia, dadosRankingEconomia,
} from "@/lib/graficosExecutivos";
import { useI18n } from "./IdiomaProvider";
import type { Traduzir } from "@/lib/i18n";

const tons = ["#1e3954", "#94a3b8", "#0f766e"];
// Teste de 23/12: a ponte mostrava "−" para economia e o ranking "+" para a mesma economia. Os dois agora dizem
// em palavras o que é (economia ou aumento), sempre com o valor positivo.
const economiaOuAumento = (economia: number, t: Traduzir) => `${economia < 0 ? t("grafico.aumentoDe") : t("grafico.economiaDe")} ${brl(Math.abs(economia))}`;

function Quadro({ titulo, resumo, children }: { titulo: string; resumo: string[]; children: ReactNode }) {
  return <figure role="img" aria-label={[titulo, ...resumo].join(". ")}
    className="my-4 min-w-0 max-w-full break-inside-avoid space-y-3 rounded-lg border border-gray-300 bg-white p-4 text-sm tabular-nums text-gray-900 [overflow-wrap:anywhere] print:text-xs">
    <figcaption className="font-semibold">{titulo}</figcaption>
    {children}
  </figure>;
}

type Trecho = { de: number; ate: number; cor: string };
function Barra({ texto, trechos, eixo }: { texto: string; trechos: Trecho[]; eixo?: number }) {
  return <div>
    <div className="mb-1">{texto}</div>
    <svg aria-hidden="true" width="100%" height="14" className="block bg-gray-50">
      <title>{texto}</title>
      {trechos.map(({ de, ate, cor }, i) => de !== ate && <rect key={i}
        x={Math.min(de, ate) + "%"} width={Math.abs(ate - de) + "%"} y="2" height="10" fill={cor} stroke="#334155" />)}
      {eixo !== undefined && <line x1={eixo + "%"} x2={eixo + "%"} y2="14" stroke="#0f172a" strokeWidth="2" />}
    </svg>
  </div>;
}

export function GraficoPonteEconomia({ c }: { c: Comparativo }) {
  const { t } = useI18n();
  const { atual, proposto, degraus } = dadosPonteEconomia(c);
  const linhas = [
    { texto: `${t("comum.atual")} · ${brl(atual / 100)}`, de: 0, ate: atual, cor: tons[0] },
    ...degraus.map(d => ({ texto: d.nome + " · " + economiaOuAumento(-d.valor / 100, t), de: d.inicio, ate: d.fim, cor: d.valor < 0 ? tons[2] : "#b45309" })),
    { texto: `${t("comum.proposto")} · ${brl(proposto / 100)}`, de: 0, ate: proposto, cor: tons[0] },
  ];
  const max = Math.max(1, ...linhas.map(l => l.ate));
  return <Quadro titulo={t("grafico.ponte")} resumo={linhas.map(l => l.texto)}>
    {linhas.map(l => <Barra key={l.texto} texto={l.texto} trechos={[{ de: l.de / max * 100, ate: l.ate / max * 100, cor: l.cor }]} />)}
  </Quadro>;
}

export function GraficoRankingEconomia({ c }: { c: Comparativo }) {
  const { t } = useI18n();
  const itens = dadosRankingEconomia(c);
  if (!itens.length) return null;
  const max = Math.max(...itens.map(i => Math.abs(i.valor)));
  const textos = itens.map(i => i.nome + " · " + economiaOuAumento(i.valor, t));
  return <Quadro titulo={t("grafico.ranking")} resumo={[t("grafico.rankingLegenda"), ...textos]}>
    <div className="flex justify-between text-xs"><span>− {t("comparativo.aumento")}</span><span>0</span><span>+ {t("comparativo.economia")}</span></div>
    {itens.map(({ valor }, i) => <Barra key={i} texto={textos[i]} eixo={50}
      trechos={[{ de: 50, ate: 50 + valor / max * 50, cor: valor < 0 ? "#b45309" : tons[2] }]} />)}
  </Quadro>;
}

export function GraficoPayback({ investimento, economia }: { investimento?: number | null; economia: number }) {
  const { t } = useI18n();
  const d = dadosPayback(investimento, economia);
  if (!d) return null;
  const textos = [`${t("grafico.mes")} 0 · ${brl(d.inicio.saldo)}`, `${t("grafico.retornoEm")} ${d.rotulo} · ${brl(0)}`, `${t("grafico.mes")} ${d.fim.mes} · ${brl(d.fim.saldo)}`];
  const x = 100 * d.retorno.mes / d.fim.mes + "%";
  const y = 100 * d.fim.saldo / (d.fim.saldo - d.inicio.saldo) + "%";
  return <Quadro titulo={t("grafico.payback")} resumo={textos}>
    <div>{textos[0]}</div>
    <svg width="100%" height="110" aria-hidden="true" className="overflow-visible">
      <title>{textos.join(". ")}</title>
      <line y1={y} y2={y} x2="100%" stroke="#475569" strokeDasharray="5 3" />
      <line x1={x} x2={x} y1={y} y2="100%" stroke="#475569" strokeDasharray="2 3" />
      {/* A economia é constante, portanto todos os meses ficam na mesma reta. */}
      <line y1="100%" x2="100%" stroke={tons[2]} strokeWidth="3" />
      <circle cx={x} cy={y} r="5" fill="white" stroke={tons[0]} strokeWidth="3" />
    </svg>
    <div className="flex flex-wrap justify-between gap-2"><strong>{textos[1]}</strong><span>{textos[2]}</span></div>
  </Quadro>;
}

export function GraficoComposicaoCustos({ atual, proposto }: PropsComposicao) {
  const { t } = useI18n();
  const barras = dadosComposicaoCustos(atual, proposto);
  const max = Math.max(...barras.map(b => b.total)) || 1;
  const linhas = barras.map(b => {
    let fim = 0;
    const trechos = b.fatias.map((f, i) => {
      const de = fim;
      fim += f.valor / max * 100;
      return { de, ate: fim, cor: tons[i] };
    });
    return { trechos, texto: b.nome + " · " + brl(b.total), detalhes: b.fatias.map(f => f.nome + " " + brl(f.valor) + " (" + formatarPercentual(f.percentual) + ")") };
  });
  return <Quadro titulo={t("grafico.composicao")} resumo={linhas.flatMap(l => [l.texto, ...l.detalhes])}>
    {linhas.map(l => <div key={l.texto}>
      <Barra {...l} />
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">{l.detalhes.map((detalhe, i) => <span key={detalhe}>{i + 1}. {detalhe}</span>)}</div>
    </div>)}
  </Quadro>;
}

type PropsComposicao = { atual: Comparativo["atual"]; proposto?: Comparativo["proposto"] | null };
type Contexto = { fluxo: Fluxo; cliente: Cliente };

export function GraficoCustoPorFase({ fluxo, cliente }: Contexto) {
  const { t } = useI18n();
  const fases = dadosCustoPorFase(fluxo.atual, fluxo.proposto, cliente);
  if (!fases.length) return null;
  const max = Math.max(...fases.flatMap(f => [f.atual, f.proposto ?? 0])) || 1;
  const grupos = fases.map(f => ({
    nome: f.nome,
    barras: [f.atual, f.proposto].flatMap((v, i) => v === null ? [] : [{
      texto: (i ? t("comum.proposto") : t("comum.atual")) + " · " + brl(v), trechos: [{ de: 0, ate: v / max * 100, cor: tons[i] }],
    }]),
  }));
  return <Quadro titulo={t("grafico.porFase")} resumo={grupos.flatMap(g => [g.nome, ...g.barras.map(b => b.texto)])}>
    {grupos.map((g, i) => <div key={i} className="break-inside-avoid">
      <strong>{g.nome}</strong>
      {g.barras.map(b => <Barra key={b.texto} {...b} />)}
    </div>)}
  </Quadro>;
}

export function GraficosDoFluxo({ fluxo, cliente, c }: Contexto & { c: Comparativo | null }) {
  return <>
    {c && <>
      <GraficoPonteEconomia c={c} />
      <GraficoRankingEconomia c={c} />
      <GraficoPayback investimento={fluxo.investimentoUnico} economia={c.resultadoLiquidoMensal} />
    </>}
    <GraficoCustoPorFase fluxo={fluxo} cliente={cliente} />
  </>;
}
