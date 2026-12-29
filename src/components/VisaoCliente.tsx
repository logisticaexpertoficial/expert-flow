"use client";
import { GraficoComposicaoCustos } from "./GraficosExecutivos";
import { estadoDoProposto, rotuloEstadoProposto } from "@/lib/estadoProposto";
import DecomposicaoEconomia from "./DecomposicaoEconomia";
import { comparativoCliente, resumoCliente } from "@/lib/cliente";
import { formatarDuracao, formatarPercentual, formatarVariacao, variacaoDeCusto } from "@/lib/formato";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { nomeExibicaoFluxo } from "@/lib/nomeExibicaoFluxo";
import { useBlueprint } from "@/lib/store";
import type { Cliente } from "@/lib/tipos";
import { useI18n } from "./IdiomaProvider";
// Painel: sempre o valor completo (o abreviado fica só no canvas e na lista lateral), para os números fecharem entre si.
const valor = (n: number) => formatarBRL(n);
export default function VisaoCliente({ cliente }: { cliente: Cliente }) {
  const { t, idioma } = useI18n();
  const selecionar = useBlueprint((s) => s.selecionar);
  const r = resumoCliente(cliente);
  const cmp = comparativoCliente(cliente);
  const porMes = t("unidade.porMes");
  return <section data-testid="visao-cliente" className="h-full overflow-auto p-6 space-y-6">
    <h2 className="text-lg font-semibold">{t("visao.titulo")} · {cliente.nome}</h2>
    {cmp.fluxosComProposto > 0 && <div data-testid="visao-quatro-respostas" className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border bg-white p-3"><p className="text-xs text-gray-500">{t("visao.custoAtual")}</p><p data-testid="vc-atual" className="numero-heroi" title={formatarBRL(cmp.atual, "mês")}>{formatarBRL(cmp.atual)}<span className="text-xs font-normal text-gray-500"> {porMes}</span></p></div>
        <div className="rounded-lg border bg-white p-3"><p className="text-xs text-gray-500">{t("visao.custoProposto")}</p><p data-testid="vc-proposto" className="numero-heroi" title={formatarBRL(cmp.proposto, "mês")}>{formatarBRL(cmp.proposto)}<span className="text-xs font-normal text-gray-500"> {porMes}</span></p></div>
        <div data-testid="vc-economia" data-sinal={variacaoDeCusto(cmp.economia).tipo} className={`rounded-lg border p-3 ${cmp.economia > 0.005 ? "border-emerald-300 bg-economia-fundo text-economia-escuro" : cmp.economia < -0.005 ? "border-red-300 bg-red-50 text-red-800" : "bg-gray-50 text-gray-700"}`}><p className="text-xs">{cmp.economia < -0.005 ? t("comparativo.aumento") : t("comparativo.economia")}</p><p className="numero-heroi" title={formatarBRL(Math.abs(cmp.economia), "mês")}>{variacaoDeCusto(cmp.economia).seta} {formatarBRL(Math.abs(cmp.economia))}<span className="text-xs font-normal"> {porMes}</span></p><p data-testid="vc-economia-ano" className="text-xs">≈ {formatarBRL(Math.abs(cmp.economia) * 12)} {t("visao.porAno")}</p><p className="text-xs">{cmp.percentual === null ? t("comparativo.semBase") : formatarPercentual(Math.abs(Math.round(cmp.percentual)))} · {t("visao.fluxosComProposto", { n: cmp.fluxosComProposto, total: cliente.fluxos.length })}{cmp.fluxosComProposto < cliente.fluxos.length && ` ${t("visao.demaisMantem")}`}</p></div>
      </div>
      <div className="rounded-lg border bg-white p-3 text-sm">
        <DecomposicaoEconomia alinhada pessoas={cmp.totais.atual.pessoasMensal - cmp.totais.proposto.pessoasMensal} total={cmp.economia} />
        <p className="mt-2 text-xs text-gray-600">{t("visao.notaVariacao")}</p>
      </div>
      {cmp.oportunidades.length > 0 && <div data-testid="vc-oportunidades" className="rounded-lg border bg-white p-3">
        <p className="text-sm font-medium">{t("visao.maiores")}</p>
        <ul className="mt-2 space-y-1 text-sm">{cmp.oportunidades.map((o, i) => { const v = variacaoDeCusto(o.economiaMensal); return <li key={`${o.fluxoId}-${i}`} className="flex justify-between gap-3"><span className="min-w-0 truncate" title={`${nomeExibicaoFluxo(o.fluxoNome)} · ${o.atividade}`}>{o.atividade} <span className="text-xs text-gray-500">· {nomeExibicaoFluxo(o.fluxoNome)}</span></span><b className={`shrink-0 tabular-nums ${v.tipo === "economia" ? "text-economia" : "text-red-700"}`}>{v.seta} {formatarBRL(v.abs)}</b></li>; })}</ul>
        <p className="mt-2 text-xs text-gray-500">{t("visao.cadaLinha")} {cmp.totalVariacoes > cmp.oportunidades.length && `${t("visao.listaMostra", { n: cmp.oportunidades.length, total: cmp.totalVariacoes })} `}{t("visao.totalInclui")}</p>
      </div>}
    </div>}
    {(cmp.atual !== 0 || cmp.proposto !== 0) && (
      <GraficoComposicaoCustos atual={cmp.totais.atual} proposto={cmp.fluxosComProposto ? cmp.totais.proposto : null} />
    )}
    <div className="rounded-lg border bg-white p-4">
      <p className="text-sm text-gray-500">{t("visao.custoTotalAtual")} <button className="cursor-help" aria-label={t("visao.comoCalculado")} title={t("visao.calculoTexto", { soma: formatarBRL(r.somaSemDeduplicar), diferenca: formatarBRL(r.economiaDeduplicacao) })}>ⓘ</button></p>
      <p className="numero-heroi" title={formatarBRL(r.totalMensal)}>{r.temDadosCusto ? valor(r.totalMensal) : t("custo.semDados")}</p>
      <p className="text-xs text-gray-500">{t("visao.completude", { n: r.completas, total: r.atividades, equipamentos: r.recursosIncompletos.length })}</p>
    </div>
    <div className="overflow-x-auto"><table aria-label={t("visao.tabela")} className="w-full text-left text-sm"><thead><tr className="border-b text-gray-500"><th scope="col" className="p-2">{t("visao.fluxo")}</th><th scope="col">{t("visao.custoMesAtual")}</th><th scope="col">{t("consolidado.tempoCiclo")}</th><th scope="col">{t("visao.cenario")}</th><th scope="col" title={t("visao.legendaSetas")}>{t("visao.diferencaMes")}</th></tr></thead><tbody>
      {r.fluxos.map(({ fluxo, atual, proposto, economia }) => <tr key={fluxo.id} className="cursor-pointer border-b hover:bg-gray-50" onClick={() => selecionar({ fluxoId: fluxo.id, etapaSelecionadaId: null })}><td className="p-2"><button className="text-blue-700 hover:underline" onClick={() => selecionar({ fluxoId: fluxo.id, etapaSelecionadaId: null })}>{nomeExibicaoFluxo(fluxo.nome)}</button></td><td title={formatarBRL(atual.totalMensal)}>{valor(atual.totalMensal)}</td><td>{formatarDuracao(atual.cicloMinutos)}</td><td>{proposto ? `${t("comum.proposto")}: ${rotuloEstadoProposto(estadoDoProposto(fluxo)!).toLocaleLowerCase(idioma)}` : t("visao.semProposto")}</td><td>{economia === null ? "—" : <span className={variacaoDeCusto(economia).tipo === "economia" ? "text-economia" : variacaoDeCusto(economia).tipo === "aumento" ? "text-red-700" : ""}>{formatarVariacao(economia, valor)}</span>}</td></tr>)}
    </tbody></table></div>
    {!r.fluxos.length && <p className="text-sm text-gray-500">{t("visao.nenhumFluxo")}</p>}
    <div><h3 className="font-medium">{t("visao.sistemasCompartilhados")}</h3>{r.sistemasCompartilhados.length ? r.sistemasCompartilhados.map(({ sistema, fluxos }) => <p key={sistema.id} className="mt-2 text-sm" title={fluxos.join(", ")}>{sistema.nome} · {fluxos.join(", ")}<span className="block text-xs text-gray-500">{t("visao.contaUma")}</span></p>) : <p className="text-sm text-gray-500">{t("visao.nenhumCompartilhado")}</p>}</div>
  </section>;
}
