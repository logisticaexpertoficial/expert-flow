"use client";

import { GraficosDoFluxo } from "./GraficosExecutivos";
import DecomposicaoEconomia from "./DecomposicaoEconomia";
import { economiaDoProposto } from "@/lib/painel-fluxo";
import { custoRecurso } from "@/lib/recursos";
import { compararCenarios, type StatusEtapa } from "@/lib/comparativo";
import { situacaoCusto, type CustoEtapa } from "@/lib/custos";
import { retornoDoInvestimento } from "@/lib/retorno";
import { formatarHoras, formatarPercentual, formatarVariacao, variacaoDeCusto } from "@/lib/formato";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { localizarSituacao, mesesRetorno, nomeCalculado } from "@/lib/i18n/calculo";
import { t as traduzirAtivo } from "@/lib/i18n";
import { useI18n } from "./IdiomaProvider";
import type { Cliente, Fluxo } from "@/lib/tipos";

/** Custo da etapa ou o que falta (custo incompleto nunca aparece como R$ 0). */
function valorEtapa(c: CustoEtapa | null) {
  if (!c) return "—";
  const s = situacaoCusto(c);
  if (s.estado === "completo") return formatarBRL(c.mensal);
  return (
    <span className="whitespace-nowrap text-amber-700" data-situacao={s.estado} title={traduzirAtivo("comparativo.incompleto")}>
      ⚠ {localizarSituacao(s).texto}
    </span>
  );
}

export const ROTULO_STATUS: Record<StatusEtapa, { texto: string; classe: string }> = {
  removida: { get texto() { return traduzirAtivo("comparativo.removida"); }, classe: "bg-red-100 text-red-800" },
  nova: { get texto() { return traduzirAtivo("comparativo.nova"); }, classe: "bg-green-100 text-green-800" },
  alterada: { get texto() { return traduzirAtivo("comparativo.alterada"); }, classe: "bg-amber-100 text-amber-800" },
  igual: { get texto() { return traduzirAtivo("comparativo.semMudanca"); }, classe: "bg-gray-100 text-gray-600" },
};

const sinal = (v: number) => (v > 0.005 ? "text-green-700" : v < -0.005 ? "text-red-700" : "");
/** UX-13: o rótulo acompanha o sentido — nunca "Economia" com valor negativo. */
const rotuloVariacao = (v: number, bom: string, ruim: string) => (variacaoDeCusto(v).tipo === "aumento" ? ruim : bom);

/** Comparativo Atual x Proposto. Usado na tela e no relatório. */
export default function Comparativo({ fluxo, cliente, mostrarGraficos = true, tituloComo: Titulo = "h2" }: {
  fluxo: Fluxo;
  cliente: Cliente;
  mostrarGraficos?: boolean;
  /** Nível dos títulos internos: h2 no editor (abaixo do h1); h3 onde já há um h2 acima (relatório e prévia). */
  tituloComo?: "h2" | "h3";
}) {
  const { t } = useI18n();
  if (!fluxo.proposto) {
    return <p className="text-gray-500">{t("comparativo.semProposto")}</p>;
  }
  const c = compararCenarios(fluxo.atual, fluxo.proposto, cliente);

  const economia = economiaDoProposto(c.atual.totalMensal, c.proposto.totalMensal);
  const retorno = retornoDoInvestimento(fluxo.investimentoUnico, economia.mensal);
  const demaisCustos = (resumo: typeof c.atual) =>
    resumo.totalMensal - resumo.etapas.reduce((soma, etapa) => soma + etapa.mensal, 0);
  const demaisAtual = demaisCustos(c.atual);
  const demaisProposto = demaisCustos(c.proposto);
  return (
    <div className="space-y-6 text-sm">
      <section data-testid="comparativo-economia-total" className={`rounded-lg border p-3 ${economia.mensal > 0 ? "bg-economia-fundo text-economia-escuro" : economia.mensal < 0 ? "bg-red-50 text-red-800" : "bg-gray-50 text-gray-600"}`}>
        <Titulo>{economia.mensal > 0 ? t("comparativo.economiaTotal") : economia.mensal < 0 ? t("comparativo.aumentoTotal") : t("comparativo.custoIgual")}</Titulo>
        <p className="text-lg font-semibold tabular-nums">{formatarBRL(Math.abs(economia.mensal), "mês")} · {economia.percentual === null ? t("comparativo.semBase") :formatarPercentual(Math.abs(Math.round(economia.percentual)))}</p>
        <DecomposicaoEconomia pessoas={c.economiaPessoasMensal} total={economia.mensal} />
      </section>
      {retorno.estado !== "sem-investimento" && (
        <section data-testid="comparativo-retorno" className="rounded-lg border bg-white p-3">
          <Titulo className="text-gray-700">{t("comparativo.retorno")}</Titulo>
          {retorno.estado === "ok" ? (
            <p className="text-lg font-semibold tabular-nums">
              {formatarBRL(retorno.investimento)} {t("comparativo.investidos")} <span data-testid="retorno-meses">{mesesRetorno(retorno.meses)}</span>
            </p>
          ) : (
            <p className="text-amber-700">{t("comparativo.semRetorno")} {formatarBRL(retorno.investimento)}.</p>
          )}
          <p className="mt-1 text-xs text-gray-600">{t("comparativo.formulaRetorno")}</p>
        </section>
      )}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 print:grid-cols-4">
        <Bloco rotulo={`${rotuloVariacao(c.economiaPessoasMensal, t("comparativo.economia"), t("comparativo.aumento"))} ${t("comparativo.emPessoasMes")}`} valor={formatarVariacao(c.economiaPessoasMensal, (n) => formatarBRL(n))} classe={sinal(c.economiaPessoasMensal)} />
        <Bloco rotulo={`${rotuloVariacao(c.economiaPessoasAnual, t("comparativo.economia"), t("comparativo.aumento"))} ${t("comparativo.emPessoasAno")}`} valor={formatarVariacao(c.economiaPessoasAnual, (n) => formatarBRL(n))} classe={sinal(c.economiaPessoasAnual)} />
        <Bloco rotulo={`${rotuloVariacao(c.horasLiberadasMes, t("comparativo.horasLiberadas"), t("comparativo.horasAMais"))} / ${t("comparativo.mes")}`} valor={formatarVariacao(c.horasLiberadasMes, formatarHoras)} classe={sinal(c.horasLiberadasMes)} />
        <Bloco
          rotulo={`${rotuloVariacao(c.resultadoLiquidoAnual, t("comparativo.resultadoLiquido"), t("comparativo.aumentoLiquido"))} ${t("comparativo.anoTotal")}`}
          valor={formatarVariacao(c.resultadoLiquidoAnual, (n) => formatarBRL(n))}
          classe={sinal(c.resultadoLiquidoAnual)}
        />
      </div>



      {/* v0.7.0 — No celular a tabela fica compacta (3 colunas de valores cabem em 390 px); se não couber, rola no bloco. */}
      <div className="overflow-x-auto" data-testid="comparativo-rolagem">
      <table aria-label={t("comparativo.tabelaTotais")} className="w-full border bg-white max-sm:text-micro max-sm:[&_td]:px-1 max-sm:[&_th]:px-1 max-sm:[&_td:first-child]:w-20 max-sm:[&_td:first-child]:whitespace-normal max-sm:[&_td:first-child]:break-words max-sm:[&_td:not(:first-child)]:whitespace-nowrap">
        <thead className="bg-gray-50 text-left text-gray-600">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium"><span className="sr-only">{t("comparativo.indicador")}</span></th>
            <th scope="col" className="px-3 py-2 font-medium text-right tabular-nums">{t("comum.atual")}</th>
            <th scope="col" className="px-3 py-2 font-medium text-right tabular-nums">{t("comum.proposto")}</th>
            <th scope="col" className="px-3 py-2 font-medium text-right tabular-nums" title={t("comparativo.legendaSetas")}>{t("comparativo.diferenca")}</th>
          </tr>
        </thead>
        <tbody>
          <Linha rotulo={t("comparativo.pessoasMes")} a={c.atual.pessoasMensal} p={c.proposto.pessoasMensal} />
          <Linha rotulo={t("comparativo.pessoasAno")} a={c.atual.pessoasAnual} p={c.proposto.pessoasAnual} />
          <tr className="border-t">
            <td className="px-3 py-1.5">{t("comparativo.horasMes")}</td>
            <td className="px-3 py-1.5 text-right tabular-nums">{formatarHoras(c.atual.horasMes)}</td>
            <td className="px-3 py-1.5 text-right tabular-nums">{formatarHoras(c.proposto.horasMes)}</td>
            <td className={`px-3 py-1.5 text-right tabular-nums ${sinal(c.horasLiberadasMes)}`}>{formatarVariacao(c.horasLiberadasMes, formatarHoras)}</td>
          </tr>
          <Linha rotulo={t("comparativo.usoMes")} a={c.atual.usoMensal} p={c.proposto.usoMensal} />
          <Linha rotulo={t("comparativo.sistemasMensais")} a={c.atual.sistemasMensal} p={c.proposto.sistemasMensal} />
          {(c.atual.equipamentosMensal > 0 || c.proposto.equipamentosMensal > 0) && (
            <Linha rotulo={t("comparativo.equipamentos")} a={c.atual.equipamentosMensal} p={c.proposto.equipamentosMensal} />
          )}
          <Linha rotulo={t("comparativo.totalMes")} a={c.atual.totalMensal} p={c.proposto.totalMensal} forte />
        </tbody>
      </table>
      </div>

      {(c.recursosNovos.length > 0 || c.recursosRemovidos.length > 0) && (
        <p className="text-gray-700" data-testid="comparativo-equipamentos">
          {c.recursosNovos.length > 0 && (
            <>{t("comparativo.equipamentosNovos")} {c.recursosNovos.map((x) => `${x.nome} (${formatarBRL(custoRecurso(x).mensal, "mês")})`).join(", ")}. </>
          )}
          {c.recursosRemovidos.length > 0 && (
            <>{t("comparativo.deixam")} {c.recursosRemovidos.map((x) => x.nome).join(", ")} — {t("comparativo.soSeLocacao")}</>
          )}
        </p>
      )}

      {(c.sistemasNovos.length > 0 || c.sistemasRemovidos.length > 0) && (
        <p className="text-gray-700">
          {c.sistemasNovos.length > 0 && (
            <>{t("comparativo.sistemasNovos")} {c.sistemasNovos.map((f) => `${f.nome} (${formatarBRL(f.custoMensal, "mês")})`).join(", ")}. </>
          )}
          {c.sistemasRemovidos.length > 0 && (
            <>
              {t("comparativo.deixam")} {c.sistemasRemovidos.map((f) => f.nome).join(", ")} — {t("comparativo.soSeCancelar")}
            </>
          )}
        </p>
      )}

      <div>
        <Titulo className="font-semibold mb-2">{t("comparativo.porAtividadeTitulo")}</Titulo>
        <div className="overflow-x-auto">
        <table aria-label={t("comparativo.porAtividade")} className="w-full min-w-[34rem] border bg-white max-sm:min-w-[28rem] max-sm:text-micro max-sm:[&_td]:px-1 max-sm:[&_th]:px-1 max-sm:[&_td:first-child]:w-20 max-sm:[&_td:first-child]:whitespace-normal max-sm:[&_td:first-child]:break-words max-sm:[&_td:not(:first-child)]:whitespace-nowrap">
          <thead className="bg-gray-50 text-left text-gray-600">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">{t("tabela.atividade")}</th>
              <th scope="col" className="px-3 py-2 font-medium">{t("comparativo.situacao")}</th>
              <th scope="col" className="px-3 py-2 font-medium text-right tabular-nums">{t("comparativo.atualMes")}</th>
              <th scope="col" className="px-3 py-2 font-medium text-right tabular-nums">{t("comparativo.propostoMes")}</th>
              <th scope="col" className="px-3 py-2 font-medium text-right tabular-nums">{t("comparativo.economiaMes")}</th>
            </tr>
          </thead>
          <tbody>
            {c.etapas.map((e) => (
              <tr key={e.id} className="border-t align-top break-inside-avoid">
                <td className="px-3 py-1.5">
                  {nomeCalculado(e.nome)}
                  {e.mudancas.length > 0 && <div className="text-xs text-gray-500">{e.mudancas.join(" · ")}</div>}
                </td>
                <td className="px-3 py-1.5">
                  <span className={`px-2 py-0.5 rounded-md text-xs whitespace-nowrap ${ROTULO_STATUS[e.status].classe}`}>
                    {ROTULO_STATUS[e.status].texto}
                  </span>
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums">{valorEtapa(e.atual)}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{valorEtapa(e.proposto)}</td>
                <td className={`px-3 py-1.5 text-right tabular-nums ${sinal(e.economiaMensal)}`}>
                  {formatarVariacao(e.economiaMensal, (n) => formatarBRL(n))}
                  {[e.atual, e.proposto].some((x) => x && situacaoCusto(x).estado !== "completo") && (
                    <span className="block text-micro text-amber-700" title={t("comparativo.versaoIncompleta")}>{t("comparativo.estimativaParcial")}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {(demaisAtual > 0.005 || demaisProposto > 0.005) && (
              <Linha rotulo={t("comparativo.demais")} a={demaisAtual} p={demaisProposto} colSpan={2} />
            )}
            <Linha rotulo={t("comparativo.totalMes")} a={c.atual.totalMensal} p={c.proposto.totalMensal} colSpan={2} forte />
          </tfoot>
        </table>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          {t("comparativo.rodape")}
        </p>
      </div>
      {mostrarGraficos && <GraficosDoFluxo fluxo={fluxo} cliente={cliente} c={c} />}
    </div>
  );
}

/** Valores de 6 e 7 dígitos usam letra menor para caber no quadro (tela e A4). */
const tamanhoValor = (valor: string) => (valor.length > 16 ? "text-sm" : valor.length > 13 ? "text-base" : "text-lg");

/** Se ainda faltar largura, a quebra é entre o prefixo (seta e "R$") e o número, nunca no meio dele. */
function partesValor(valor: string) {
  const corte = valor.indexOf("R$\u00a0");
  if (corte < 0) return valor;
  return (
    <>
      <span className="inline-block whitespace-nowrap">{valor.slice(0, corte + 2)}</span>{" "}
      <span className="inline-block whitespace-nowrap">{valor.slice(corte + 3)}</span>
    </>
  );
}

function Bloco({ rotulo, valor, classe }: { rotulo: string; valor: string; classe: string }) {
  return (
    <div className="min-w-0 rounded-lg border bg-white p-3" data-testid="quadro-comparativo">
      <div className="text-xs text-gray-500">{rotulo}</div>
      <div className={`${tamanhoValor(valor)} font-semibold tabular-nums ${classe}`} data-testid="valor-quadro">{partesValor(valor)}</div>
    </div>
  );
}

function Linha({ rotulo, a, p, economia, forte = false, colSpan }: { rotulo: string; a: number | null; p: number | null; economia?: number; forte?: boolean; colSpan?: number }) {
  const eco = economia ?? (a ?? 0) - (p ?? 0);
  return (
    <tr className={`border-t ${forte ? "font-semibold" : ""}`}>
      <td colSpan={colSpan} className="px-3 py-1.5">{rotulo}</td>
      <td className="px-3 py-1.5 text-right tabular-nums">{a === null ? "" : formatarBRL(a)}</td>
      <td className="px-3 py-1.5 text-right tabular-nums">{p === null ? "" : formatarBRL(p)}</td>
      <td className={`px-3 py-1.5 text-right tabular-nums ${sinal(eco)}`}>{formatarVariacao(eco, (n) => formatarBRL(n))}</td>
    </tr>
  );
}
