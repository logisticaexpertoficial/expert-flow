"use client";

import { GraficosDoFluxo } from "./GraficosExecutivos";
import DecomposicaoEconomia from "./DecomposicaoEconomia";
import { economiaDoProposto } from "@/lib/painel-fluxo";
import { custoRecurso } from "@/lib/recursos";
import { compararCenarios, type StatusEtapa } from "@/lib/comparativo";
import { situacaoCusto, type CustoEtapa } from "@/lib/custos";
import { formatarMeses, retornoDoInvestimento } from "@/lib/retorno";
import { formatarBRL, formatarHoras, formatarPercentual, formatarVariacao, variacaoDeCusto } from "@/lib/formato";
import type { Cliente, Fluxo } from "@/lib/tipos";

/** Custo da etapa ou o que falta (custo incompleto nunca aparece como R$ 0). */
function valorEtapa(c: CustoEtapa | null) {
  if (!c) return "—";
  const s = situacaoCusto(c);
  if (s.estado === "completo") return formatarBRL(c.mensal);
  return (
    <span className="whitespace-nowrap text-amber-700" data-situacao={s.estado} title="Custo incompleto: não é R$ 0 de verdade">
      ⚠ {s.texto}
    </span>
  );
}

export const ROTULO_STATUS: Record<StatusEtapa, { texto: string; classe: string }> = {
  removida: { texto: "Removida", classe: "bg-red-100 text-red-800" },
  nova: { texto: "Nova", classe: "bg-green-100 text-green-800" },
  alterada: { texto: "Alterada", classe: "bg-amber-100 text-amber-800" },
  igual: { texto: "Sem mudança", classe: "bg-gray-100 text-gray-600" },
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
  if (!fluxo.proposto) {
    return <p className="text-gray-500">Este fluxo ainda não tem cenário Proposto.</p>;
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
        <Titulo>{economia.mensal > 0 ? "Economia total" : economia.mensal < 0 ? "Aumento total" : "Custo total igual"}</Titulo>
        <p className="text-lg font-semibold tabular-nums">{formatarBRL(Math.abs(economia.mensal), "mês")} · {economia.percentual === null ? "sem base" : formatarPercentual(Math.abs(Math.round(economia.percentual)))}</p>
        <DecomposicaoEconomia pessoas={c.economiaPessoasMensal} total={economia.mensal} />
      </section>
      {retorno.estado !== "sem-investimento" && (
        <section data-testid="comparativo-retorno" className="rounded-lg border bg-white p-3">
          <Titulo className="text-gray-700">Retorno do investimento</Titulo>
          {retorno.estado === "ok" ? (
            <p className="text-lg font-semibold tabular-nums">
              {formatarBRL(retorno.investimento)} investidos · retorno em <span data-testid="retorno-meses">{formatarMeses(retorno.meses)}</span>
            </p>
          ) : (
            <p className="text-amber-700">O Proposto não reduz o custo mensal, então não há retorno a calcular para o investimento de {formatarBRL(retorno.investimento)}.</p>
          )}
          <p className="mt-1 text-xs text-gray-600">Investimento ÷ economia total por mês. Não considera prazo de implantação, desconto nem inflação.</p>
        </section>
      )}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 print:grid-cols-4">
        <Bloco rotulo={`${rotuloVariacao(c.economiaPessoasMensal, "Economia", "Aumento")} em pessoas / mês`} valor={formatarVariacao(c.economiaPessoasMensal)} classe={sinal(c.economiaPessoasMensal)} />
        <Bloco rotulo={`${rotuloVariacao(c.economiaPessoasAnual, "Economia", "Aumento")} em pessoas / ano`} valor={formatarVariacao(c.economiaPessoasAnual)} classe={sinal(c.economiaPessoasAnual)} />
        <Bloco rotulo={rotuloVariacao(c.horasLiberadasMes, "Horas liberadas", "Horas a mais") + " / mês"} valor={formatarVariacao(c.horasLiberadasMes, formatarHoras)} classe={sinal(c.horasLiberadasMes)} />
        <Bloco
          rotulo={`${rotuloVariacao(c.resultadoLiquidoAnual, "Resultado líquido", "Aumento líquido")} / ano (total: pessoas, sistemas e equipamentos)`}
          valor={formatarVariacao(c.resultadoLiquidoAnual)}
          classe={sinal(c.resultadoLiquidoAnual)}
        />
      </div>



      {/* v0.7.0 — No celular a tabela fica compacta (3 colunas de valores cabem em 390 px); se não couber, rola no bloco. */}
      <div className="overflow-x-auto" data-testid="comparativo-rolagem">
      <table aria-label="Comparativo de totais: Atual, Proposto e diferença" className="w-full border bg-white max-sm:text-micro max-sm:[&_td]:px-1 max-sm:[&_th]:px-1 max-sm:[&_td:first-child]:w-20 max-sm:[&_td:first-child]:whitespace-normal max-sm:[&_td:first-child]:break-words max-sm:[&_td:not(:first-child)]:whitespace-nowrap">
        <thead className="bg-gray-50 text-left text-gray-600">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium"><span className="sr-only">Indicador</span></th>
            <th scope="col" className="px-3 py-2 font-medium text-right tabular-nums">Atual</th>
            <th scope="col" className="px-3 py-2 font-medium text-right tabular-nums">Proposto</th>
            <th scope="col" className="px-3 py-2 font-medium text-right tabular-nums" title="↓ o custo cai (economia) · ↑ o custo sobe (aumento)">Diferença</th>
          </tr>
        </thead>
        <tbody>
          <Linha rotulo="Pessoas / mês" a={c.atual.pessoasMensal} p={c.proposto.pessoasMensal} />
          <Linha rotulo="Pessoas / ano" a={c.atual.pessoasAnual} p={c.proposto.pessoasAnual} />
          <tr className="border-t">
            <td className="px-3 py-1.5">Horas / mês</td>
            <td className="px-3 py-1.5 text-right tabular-nums">{formatarHoras(c.atual.horasMes)}</td>
            <td className="px-3 py-1.5 text-right tabular-nums">{formatarHoras(c.proposto.horasMes)}</td>
            <td className={`px-3 py-1.5 text-right tabular-nums ${sinal(c.horasLiberadasMes)}`}>{formatarVariacao(c.horasLiberadasMes, formatarHoras)}</td>
          </tr>
          <Linha rotulo="Sistemas por uso / mês" a={c.atual.usoMensal} p={c.proposto.usoMensal} />
          <Linha rotulo="Sistemas mensais (1× por fluxo)" a={c.atual.sistemasMensal} p={c.proposto.sistemasMensal} />
          {(c.atual.equipamentosMensal > 0 || c.proposto.equipamentosMensal > 0) && (
            <Linha rotulo="Equipamentos (1× por fluxo)" a={c.atual.equipamentosMensal} p={c.proposto.equipamentosMensal} />
          )}
          <Linha rotulo="Total / mês" a={c.atual.totalMensal} p={c.proposto.totalMensal} forte />
        </tbody>
      </table>
      </div>

      {(c.recursosNovos.length > 0 || c.recursosRemovidos.length > 0) && (
        <p className="text-gray-700" data-testid="comparativo-equipamentos">
          {c.recursosNovos.length > 0 && (
            <>Equipamentos novos no proposto: {c.recursosNovos.map((x) => `${x.nome} (${formatarBRL(custoRecurso(x).mensal, "mês")})`).join(", ")}. </>
          )}
          {c.recursosRemovidos.length > 0 && (
            <>Deixam de ser usados neste fluxo: {c.recursosRemovidos.map((x) => x.nome).join(", ")} — só vira economia real se a locação ou o uso forem de fato reduzidos.</>
          )}
        </p>
      )}

      {(c.sistemasNovos.length > 0 || c.sistemasRemovidos.length > 0) && (
        <p className="text-gray-700">
          {c.sistemasNovos.length > 0 && (
            <>Sistemas novos no proposto: {c.sistemasNovos.map((f) => `${f.nome} (${formatarBRL(f.custoMensal, "mês")})`).join(", ")}. </>
          )}
          {c.sistemasRemovidos.length > 0 && (
            <>
              Deixam de ser usados neste fluxo: {c.sistemasRemovidos.map((f) => f.nome).join(", ")} — o custo mensal só vira
              economia real se a assinatura for cancelada.
            </>
          )}
        </p>
      )}

      <div>
        <Titulo className="font-semibold mb-2">Diferença por atividade</Titulo>
        <div className="overflow-x-auto">
        <table aria-label="Comparativo por atividade" className="w-full min-w-[34rem] border bg-white max-sm:min-w-[28rem] max-sm:text-micro max-sm:[&_td]:px-1 max-sm:[&_th]:px-1 max-sm:[&_td:first-child]:w-20 max-sm:[&_td:first-child]:whitespace-normal max-sm:[&_td:first-child]:break-words max-sm:[&_td:not(:first-child)]:whitespace-nowrap">
          <thead className="bg-gray-50 text-left text-gray-600">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Atividade</th>
              <th scope="col" className="px-3 py-2 font-medium">Situação</th>
              <th scope="col" className="px-3 py-2 font-medium text-right tabular-nums">Atual / mês</th>
              <th scope="col" className="px-3 py-2 font-medium text-right tabular-nums">Proposto / mês</th>
              <th scope="col" className="px-3 py-2 font-medium text-right tabular-nums">Economia / mês</th>
            </tr>
          </thead>
          <tbody>
            {c.etapas.map((e) => (
              <tr key={e.id} className="border-t align-top break-inside-avoid">
                <td className="px-3 py-1.5">
                  {e.nome}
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
                  {formatarVariacao(e.economiaMensal)}
                  {[e.atual, e.proposto].some((x) => x && situacaoCusto(x).estado !== "completo") && (
                    <span className="block text-micro text-amber-700" title="Uma das versões tem custo incompleto">estimativa parcial</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {(demaisAtual > 0.005 || demaisProposto > 0.005) && (
              <Linha rotulo="Mensalidades, equipamentos e subprocessos" a={demaisAtual} p={demaisProposto} colSpan={2} />
            )}
            <Linha rotulo="Total / mês" a={c.atual.totalMensal} p={c.proposto.totalMensal} colSpan={2} forte />
          </tfoot>
        </table>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          ↓ verde = o proposto custa menos (economia); ↑ vermelho = custa mais (aumento). Cada atividade inclui pessoas e sistemas por uso.
          Os subprocessos são detalhados no relatório do fluxo referenciado.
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
      <td className={`px-3 py-1.5 text-right tabular-nums ${sinal(eco)}`}>{formatarVariacao(eco)}</td>
    </tr>
  );
}
