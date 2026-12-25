import { resumoCenario, situacaoCusto } from "@/lib/custos";
import { plural, formatarBRL, formatarNumero } from "@/lib/formato";
import { oportunidades, REGRA_OPORTUNIDADES } from "@/lib/oportunidades";
import { composicaoCusto } from "@/lib/painel-fluxo";
import { INFO_TIPO_ATIVIDADE } from "@/lib/tipoAtividade";
import type { Cenario, Cliente } from "@/lib/tipos";

const NOTA_POR_MODO = "Por modo: pessoas + sistemas por uso, incluindo subprocessos. Assinaturas mensais e equipamentos ficam separados, sem rateio. Soma das linhas = total do fluxo.";

export default function AnaliseFluxo({
  cenario,
  cliente,
  compacto = false,
  somenteCustoPorModo = false,
}: {
  cenario: Cenario;
  cliente: Cliente;
  /** No relatório, mantém todas as informações abertas para impressão. */
  compacto?: boolean;
  /** No relatório completo as oportunidades e a regra de pontuação ficam só na seção própria. */
  somenteCustoPorModo?: boolean;
}) {
  const r = resumoCenario(cenario, cliente);
  const lista = somenteCustoPorModo ? [] : oportunidades(cenario, cliente);
  const partes = composicaoCusto(r);
  const item = (e: (typeof lista)[number]) => (
    <li key={e.id} className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="text-gray-700 break-words">{e.nome} · {INFO_TIPO_ATIVIDADE[e.tipo].rotulo}</div>
        <div className="text-xs text-gray-500">
          {situacaoCusto(e).estado === "completo" ? (
            `${formatarBRL(e.mensal, "mês")}`
          ) : (
            <span className="text-amber-700" title="Custo incompleto: não é R$ 0 de verdade">⚠ {situacaoCusto(e).texto}</span>
          )}{" "}
          · {plural(e.frequenciaMensal, "vez", "vezes")}/mês · {formatarNumero(e.tempoMinutos)} min/execução
        </div>
      </div>
      <span className="shrink-0 rounded-md bg-gray-100 px-2 py-1 text-xs font-medium tabular-nums text-gray-700" title="Pontuação de prioridade para análise">{e.pontuacao}/100</span>
    </li>
  );
  return (
    <div className="space-y-4 text-sm">
      {!somenteCustoPorModo && <section>
        <h3 className="font-medium text-gray-700">Oportunidades de automação</h3>
        {lista.length ? (
          <>
            <ol className="mt-3 space-y-3">{(compacto ? lista.slice(0, 3) : lista).map(item)}</ol>
            {compacto && lista.length > 3 && (
              <details className="mt-3 text-xs text-gray-500">
                <summary className="cursor-pointer">Mais oportunidades</summary>
                <ol start={4} className="mt-3 space-y-3">{lista.slice(3).map(item)}</ol>
              </details>
            )}
          </>
        ) : (
          <p className="mt-2 text-xs text-gray-500">Nenhuma oportunidade identificada neste fluxo.</p>
        )}
        <details open={!compacto} className="mt-3 text-xs text-gray-500">
          <summary className="cursor-pointer">A pontuação indica o que analisar primeiro. Ela não prevê economia.</summary>
          <p className="mt-2">{REGRA_OPORTUNIDADES}</p>
          <p className="mt-2">As oportunidades são das atividades deste fluxo. Para analisar subprocessos, abra o fluxo referenciado.</p>
        </details>
      </section>}

      <section data-testid="custo-por-modo" className={`border-t pt-3 text-xs text-gray-500 ${somenteCustoPorModo ? "break-inside-avoid" : ""}`}>
        <h3 className="font-medium">Custo por modo de execução</h3>
        <div className="mt-2 flex h-1.5 overflow-hidden rounded-md bg-gray-100" role="img" aria-label={r.totalMensal > 0 ? partes.map((p) => `${p.rotulo}: ${formatarBRL(p.mensal)}, ${formatarNumero(p.percentual)}%`).join("; ") : "Sem custo mensal"}>
          {partes.map((p) => <span key={p.id} style={{ width: `${p.percentual}%`, backgroundColor: p.cor }} title={`${p.rotulo}: ${formatarBRL(p.mensal, "mês")}`} />)}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1" aria-hidden={somenteCustoPorModo ? undefined : true}>
          {/* No relatório os valores vão na própria legenda: uma lista à parte empurrava o bloco para outra página. */}
          {partes.filter((p) => somenteCustoPorModo || p.mensal > 0).map((p) => <span key={p.id} className="inline-flex items-center gap-1 tabular-nums"><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: p.cor }} />{p.rotulo}{somenteCustoPorModo && `: ${formatarBRL(p.mensal, "mês")} (${formatarNumero(p.percentual)}%)`}</span>)}
        </div>
        {somenteCustoPorModo ? <p className="mt-1">{NOTA_POR_MODO}</p> : (
          <details open={!compacto} className="mt-2">
            <summary className="cursor-pointer">Valores e composição do custo</summary>
            <dl className="mt-2 space-y-1">
              {partes.map((p) => <div key={p.id} className="flex justify-between gap-2"><dt>{p.rotulo}</dt><dd className="tabular-nums">{formatarBRL(p.mensal, "mês")}</dd></div>)}
            </dl>
            <p className="mt-2">{NOTA_POR_MODO}</p>
          </details>
        )}
      </section>
      {r.avisosSubprocessos.map((a, i) => <p key={i} className="text-xs text-amber-700">{a}</p>)}
    </div>
  );
}
