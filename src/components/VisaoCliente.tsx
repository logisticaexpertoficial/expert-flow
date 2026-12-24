"use client";
import { GraficoComposicaoCustos } from "./GraficosExecutivos";
import { estadoDoProposto, rotuloEstadoProposto } from "@/lib/estadoProposto";
import DecomposicaoEconomia from "./DecomposicaoEconomia";
import { comparativoCliente, resumoCliente } from "@/lib/cliente";
import { formatarBRL, formatarDuracao, formatarPercentual, formatarVariacao, variacaoDeCusto } from "@/lib/formato";
import { nomeExibicaoFluxo } from "@/lib/nomeExibicaoFluxo";
import { useBlueprint } from "@/lib/store";
import type { Cliente } from "@/lib/tipos";
// Painel: sempre o valor completo (o abreviado fica só no canvas e na lista lateral), para os números fecharem entre si.
const valor = (n: number) => formatarBRL(n);
export default function VisaoCliente({ cliente }: { cliente: Cliente }) {
  const selecionar = useBlueprint((s) => s.selecionar);
  const r = resumoCliente(cliente);
  const cmp = comparativoCliente(cliente);
  return <section data-testid="visao-cliente" className="h-full overflow-auto p-6 space-y-6">
    <h2 className="text-lg font-semibold">Visão do cliente · {cliente.nome}</h2>
    {cmp.fluxosComProposto > 0 && <div data-testid="visao-quatro-respostas" className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border bg-white p-3"><p className="text-xs text-gray-500">Custo atual</p><p data-testid="vc-atual" className="numero-heroi" title={formatarBRL(cmp.atual, "mês")}>{formatarBRL(cmp.atual)}<span className="text-xs font-normal text-gray-500"> /mês</span></p></div>
        <div className="rounded-lg border bg-white p-3"><p className="text-xs text-gray-500">Custo proposto</p><p data-testid="vc-proposto" className="numero-heroi" title={formatarBRL(cmp.proposto, "mês")}>{formatarBRL(cmp.proposto)}<span className="text-xs font-normal text-gray-500"> /mês</span></p></div>
        <div data-testid="vc-economia" data-sinal={variacaoDeCusto(cmp.economia).tipo} className={`rounded-lg border p-3 ${cmp.economia > 0.005 ? "border-emerald-300 bg-economia-fundo text-economia-escuro" : cmp.economia < -0.005 ? "border-red-300 bg-red-50 text-red-800" : "bg-gray-50 text-gray-700"}`}><p className="text-xs">{cmp.economia < -0.005 ? "Aumento" : "Economia"}</p><p className="numero-heroi" title={formatarBRL(Math.abs(cmp.economia), "mês")}>{variacaoDeCusto(cmp.economia).seta} {formatarBRL(Math.abs(cmp.economia))}<span className="text-xs font-normal"> /mês</span></p><p data-testid="vc-economia-ano" className="text-xs">≈ {formatarBRL(Math.abs(cmp.economia) * 12)} por ano</p><p className="text-xs">{cmp.percentual === null ? "sem base" : formatarPercentual(Math.abs(Math.round(cmp.percentual)))} · Fluxos com Proposto: {cmp.fluxosComProposto} de {cliente.fluxos.length}.{cmp.fluxosComProposto < cliente.fluxos.length && " Os demais mantêm o custo atual."}</p></div>
      </div>
      <div className="rounded-lg border bg-white p-3 text-sm">
        <DecomposicaoEconomia alinhada pessoas={cmp.totais.atual.pessoasMensal - cmp.totais.proposto.pessoasMensal} total={cmp.economia} />
        <p className="mt-2 text-xs text-gray-600">A variação em sistemas e equipamentos inclui uso por execução e custos fixos. Cada mensalidade conta uma vez por cliente. O sinal − indica custo adicional.</p>
      </div>
      {cmp.oportunidades.length > 0 && <div data-testid="vc-oportunidades" className="rounded-lg border bg-white p-3">
        <p className="text-sm font-medium">Maiores oportunidades</p>
        <ul className="mt-2 space-y-1 text-sm">{cmp.oportunidades.map((o, i) => { const v = variacaoDeCusto(o.economiaMensal); return <li key={`${o.fluxoId}-${i}`} className="flex justify-between gap-3"><span className="min-w-0 truncate" title={`${nomeExibicaoFluxo(o.fluxoNome)} · ${o.atividade}`}>{o.atividade} <span className="text-xs text-gray-500">· {nomeExibicaoFluxo(o.fluxoNome)}</span></span><b className={`shrink-0 tabular-nums ${v.tipo === "economia" ? "text-economia" : "text-red-700"}`}>{v.seta} {formatarBRL(v.abs)}</b></li>; })}</ul>
        <p className="mt-2 text-xs text-gray-500">Cada linha inclui pessoas e uso de sistemas por execução. {cmp.totalVariacoes > cmp.oportunidades.length && `A lista mostra as ${cmp.oportunidades.length} maiores variações de ${cmp.totalVariacoes}. `}O total inclui todas as atividades, as mensalidades de sistemas e os equipamentos.</p>
      </div>}
    </div>}
    {(cmp.atual !== 0 || cmp.proposto !== 0) && (
      <GraficoComposicaoCustos atual={cmp.totais.atual} proposto={cmp.fluxosComProposto ? cmp.totais.proposto : null} />
    )}
    <div className="rounded-lg border bg-white p-4">
      <p className="text-sm text-gray-500">Custo total/mês · Atual <button className="cursor-help" aria-label="Como o total do cliente é calculado" title={`Cada fluxo contribui com pessoas e uso uma vez, sem repetir subprocessos. Mensalidades de sistemas e equipamentos contam 1× por cliente. Soma sem deduplicar: ${formatarBRL(r.somaSemDeduplicar)}. Diferença: ${formatarBRL(r.economiaDeduplicacao)}.`}>ⓘ</button></p>
      <p className="numero-heroi" title={formatarBRL(r.totalMensal)}>{r.temDadosCusto ? valor(r.totalMensal) : "Sem dados de custo"}</p>
      <p className="text-xs text-gray-500">Completude: {r.completas} de {r.atividades} atividades com custo completo · {r.recursosIncompletos.length} equipamentos incompletos</p>
    </div>
    <div className="overflow-x-auto"><table aria-label="Fluxos do cliente: Atual, Proposto e economia" className="w-full text-left text-sm"><thead><tr className="border-b text-gray-500"><th scope="col" className="p-2">Fluxo</th><th scope="col">Custo/mês · Atual</th><th scope="col">Tempo por ciclo</th><th scope="col">Cenário</th><th scope="col" title="↓ verde = o proposto custa menos; ↑ vermelho = custa mais">Diferença/mês</th></tr></thead><tbody>
      {r.fluxos.map(({ fluxo, atual, proposto, economia }) => <tr key={fluxo.id} className="cursor-pointer border-b hover:bg-gray-50" onClick={() => selecionar({ fluxoId: fluxo.id, etapaSelecionadaId: null })}><td className="p-2"><button className="text-blue-700 hover:underline" onClick={() => selecionar({ fluxoId: fluxo.id, etapaSelecionadaId: null })}>{nomeExibicaoFluxo(fluxo.nome)}</button></td><td title={formatarBRL(atual.totalMensal)}>{valor(atual.totalMensal)}</td><td>{formatarDuracao(atual.cicloMinutos)}</td><td>{proposto ? `Proposto: ${rotuloEstadoProposto(estadoDoProposto(fluxo)!).toLocaleLowerCase("pt-BR")}` : "Sem proposto"}</td><td>{economia === null ? "—" : <span className={variacaoDeCusto(economia).tipo === "economia" ? "text-economia" : variacaoDeCusto(economia).tipo === "aumento" ? "text-red-700" : ""}>{formatarVariacao(economia, valor)}</span>}</td></tr>)}
    </tbody></table></div>
    {!r.fluxos.length && <p className="text-sm text-gray-500">Nenhum fluxo cadastrado.</p>}
    <div><h3 className="font-medium">Sistemas compartilhados</h3>{r.sistemasCompartilhados.length ? r.sistemasCompartilhados.map(({ sistema, fluxos }) => <p key={sistema.id} className="mt-2 text-sm" title={fluxos.join(", ")}>{sistema.nome} · {fluxos.join(", ")}<span className="block text-xs text-gray-500">No total do cliente a mensalidade conta 1×</span></p>) : <p className="text-sm text-gray-500">Nenhum sistema compartilhado.</p>}</div>
  </section>;
}
