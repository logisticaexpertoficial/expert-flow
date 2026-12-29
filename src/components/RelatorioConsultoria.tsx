import { GraficosDoFluxo, GraficoComposicaoCustos } from "./GraficosExecutivos";
import DecomposicaoEconomia from "./DecomposicaoEconomia";
import SeloExemplo from "./SeloExemplo";
import type { ReactNode } from "react";
import { versaoApp } from "@/lib/versao";
import AnaliseFluxo from "@/components/AnaliseFluxo";
import Comparativo from "@/components/Comparativo";
import DesenhoExportavel from "@/components/DesenhoExportavel";
import DesenhoFluxo from "@/components/DesenhoFluxo";
import DetalheDesenho from "@/components/DetalheDesenho";
import GraficoCapa from "@/components/GraficoCapa";
import LogoSistema from "@/components/LogoSistema";
import IdentidadeConsultor from "@/components/MarcaConsultor";
import TabelaCustos from "@/components/TabelaCustos";
import ResumoTiposAtividade, { NotaTiposInferidos } from "@/components/ResumoTiposAtividade";
import { REGRA_ANTIDUPLICIDADE, REGRA_EQUIPAMENTOS, REGRA_PESSOAS, REGRA_SISTEMAS } from "@/components/textos";
import { formatarBRL, formatarData, formatarHoras, formatarNumero, plural } from "@/lib/formato";
import { REGRA_OPORTUNIDADES } from "@/lib/oportunidades";
import { HORAS_FTE_MES, resumoExecutivo, variacaoHoras, type FormatoLinha, type LinhaExecutiva } from "@/lib/relatorio";
import { secoesVisiveis, tituloCenariosRelatorio, TODAS_SECOES, type SecaoRelatorio } from "@/lib/modelosRelatorio";
import { marcaPreenchida, type MarcaConsultor } from "@/lib/marca";
import { custoRecurso, recursosDosFluxos } from "@/lib/recursos";
import { INFO_TIPO_ATIVIDADE } from "@/lib/tipoAtividade";
import { INFO_MODO } from "@/lib/modos";
import { pessoasEmTempoIntegral } from "@/lib/apresentacaoEconomia";
import type { Cliente, Fluxo } from "@/lib/tipos";

// Relatório de consultoria (F2). Componente puro: não lê nem grava o store. A página do
// consultor injeta o editor de premissas; a visão compartilhada (/compartilhar) não injeta nada.


function formatar(v: number, f: FormatoLinha) {
  if (f === "brl") return formatarBRL(v);
  if (f === "horas") return formatarHoras(v);
  return formatarNumero(v);
}

function Variacao({ l }: { l: LinhaExecutiva }) {
  if (l.reducao === null) return null;
  if (Math.abs(l.reducao) < 0.005) return <span className="text-slate-500">—</span>;
  const reduz = l.reducao > 0;
  return (
    <span className={reduz ? "text-economia" : "text-rose-700"}>
      {/* Auditoria N8: mesma regra do app (↓ economia, ↑ aumento), sem − nem + na frente do valor. */}
      {reduz ? "↓" : "↑"}{"\u00a0"}
      {formatar(Math.abs(l.reducao), l.formato)}
    </span>
  );
}

export default function RelatorioConsultoria({
  cliente,
  fluxo,
  somenteLeitura = false,
  editorPremissas,
  geradoEm,
  marca,
  secoes,
  taxasPorCargo = true,
}: {
  cliente: Cliente;
  fluxo: Fluxo;
  somenteLeitura?: boolean;
  /** Só na página do consultor (fica fora da impressão). */
  editorPremissas?: ReactNode;
  geradoEm?: string;
  /** Marca do consultor na capa (F3). Vazia = só "Expert Flow". */
  marca?: MarcaConsultor | null;
  /** F6: seções a mostrar (ausente = todas, como sempre foi). "Pontos de atenção" não some se há custo incompleto. */
  secoes?: readonly SecaoRelatorio[];
  /** F6: false omite as taxas de R$/h por cargo da metodologia (modelo estratégico). */
  taxasPorCargo?: boolean;
}) {
  const comMarca = marcaPreenchida(marca) ? marca : null;
  const r = resumoExecutivo(fluxo, cliente);
  const recursosCapa = recursosDosFluxos(cliente, [fluxo]);
  const comp = r.comp;
  const horas = comp && variacaoHoras(comp.horasLiberadasMes);
  const tituloCenarios = tituloCenariosRelatorio(!!comp);
  const data = formatarData(geradoEm ? new Date(geradoEm) : new Date());
  const todasEtapas = [...fluxo.atual.nodes, ...(fluxo.proposto?.nodes ?? [])];
  const cargosUsados = cliente.cargos.filter((c) => todasEtapas.some((n) => n.data.cargoId === c.id));
  const manuais = [...new Set([...r.atual.etapas, ...(comp?.proposto.etapas ?? [])].filter((e) => e.origemCustoHora === "manual").map((e) => e.nome))];
  const avisosSub = [...new Set([...r.atual.avisosSubprocessos, ...(comp?.proposto.avisosSubprocessos ?? [])])];
  let n = 0;
  const num = () => ++n;
  /** Tudo pendente: "R$ 0,00" na capa seria lido como custo real. */
  const semDadosDeCusto = r.pendencias.length > 0 && r.manchete.valorAnual < 0.005;
  const visiveis = secoesVisiveis(secoes ?? TODAS_SECOES, { temProposto: !!fluxo.proposto, temPendencias: r.pendencias.length > 0 });
  const ver = (id: SecaoRelatorio) => visiveis.has(id);

  return (
    <article className="relatorio mx-auto max-w-4xl bg-white text-slate-900 shadow print:shadow-none" data-somente-leitura={somenteLeitura ? "sim" : "nao"}>
      {/* Sem a capa (modelo personalizado), a página continua com um h1. */}
      {!ver("capa") && <h1 className="sr-only">{fluxo.nome}</h1>}
      {/* ---------- Capa ---------- */}
      {ver("capa") && (
      <section data-testid="capa" className="capa flex min-h-[1000px] flex-col p-12 max-sm:p-5 print:min-h-[263mm] print:p-0 break-after-page">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <span data-testid="capa-cabecalho-marca" className="flex items-center gap-4">
            <span data-testid="capa-marca-topo"><IdentidadeConsultor marca={marca} /></span>
          </span>
          <span className="text-xs text-slate-500">Diagnóstico de processo · {data}</span>
        </div>
        <div className="flex flex-1 flex-col justify-center py-10 print:py-4">
          <div className="text-sm font-medium uppercase tracking-wider text-economia" data-testid="capa-cenario">{tituloCenarios}</div>
          <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight max-sm:text-2xl">{fluxo.nome}</h1>
          {(fluxo.exemplo || cliente.exemplo) && <div className="mt-2"><SeloExemplo /></div>}
          <div className="mt-3 text-lg text-slate-600">
            Cliente: <strong className="font-semibold text-slate-800">{cliente.nome}</strong>
          </div>
          <div data-testid="capa-manchete" className={`mt-12 border-l-4 pl-6 print:mt-6 ${r.manchete.positivo ? "border-emerald-600" : "border-rose-600"}`}>
            <div className="text-sm uppercase tracking-wider text-slate-500">{r.manchete.rotulo}{r.pendencias.length > 0 && " (parcial)"}</div>
            {/* Reteste de 23/12: com overflow-x-auto a fonte grande gerava uma barrinha de rolagem vertical (▲●▼) na capa.
                O valor quebra só entre o número e o "/ano", nunca rola. */}
            <div className={`mt-1 flex flex-wrap items-baseline gap-x-2 text-5xl font-semibold tabular-nums tracking-tight max-sm:text-3xl ${r.manchete.positivo ? "text-slate-900" : "text-rose-700"}`}>
              {semDadosDeCusto ? "Sem dados de custo" : (
                <>
                  <span className="whitespace-nowrap">{formatarBRL(r.manchete.valorAnual)}</span>
                  <span className="text-2xl font-normal text-slate-500 max-sm:text-lg">/ano</span>
                </>
              )}
            </div>
            <div className="mt-2 text-base text-slate-600 tabular-nums">
              {!semDadosDeCusto && formatarBRL(r.manchete.valorMensal, "mês")}
              {r.horasLiberadasMes !== null && r.horasLiberadasMes > 0 && (
                <>
                  {" "}· {formatarHoras(r.horasLiberadasMes)}/mês liberadas (≈ {pessoasEmTempoIntegral(r.ftes!)} em tempo integral)
                </>
              )}
            </div>
            {r.investimentoCapa && <p className="mt-2 text-sm text-slate-700">{r.investimentoCapa}</p>}
            {r.pendencias.length > 0 && (
              <div className="mt-3 text-sm text-amber-800">
                ⚠ {contarPendencias(r.pendencias, false)} com custo incompleto: valores subestimados (ver Pontos de atenção).
              </div>
            )}
          </div>
          <GraficoCapa atual={r.atual} proposto={comp?.proposto ?? null} />
        </div>
        {r.sistemas.length > 0 && (
          <div data-testid="capa-sistemas" className="border-t border-slate-200 pt-5">
            <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Sistemas avaliados</div>
            <ul className="flex flex-wrap gap-x-6 gap-y-3">
              {r.sistemas.map((s) => (
                <li key={s.id} className="flex items-center gap-2 text-sm text-slate-700">
                  <LogoSistema sistema={s} tamanho={28} />
                  {s.nome}
                </li>
              ))}
            </ul>
          </div>
        )}
        {recursosCapa.length > 0 && (
          <div data-testid="capa-recursos" className="mt-5 border-t border-slate-200 pt-5">
            <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Equipamentos envolvidos</div>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm text-slate-700">
              {recursosCapa.map((rec) => (
                <li key={rec.id} className="flex justify-between gap-3">
                  <span className="min-w-0">{rec.nome} <span className="text-slate-500">· {formatarNumero(rec.quantidade)} un.</span></span>
                  <span className="shrink-0 tabular-nums text-slate-500">{custoRecurso(rec).estado === "completo" ? `${formatarBRL(custoRecurso(rec).mensal, "mês")}` : "— incompleto"}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-slate-500">Custo estimado (quantidade × horas previstas × R$/h), somado 1× ao total do fluxo; o ranking de atividades não inclui equipamentos.</p>
          </div>
        )}
        {comMarca && (
          <div data-testid="capa-marca" className="mt-6 border-t border-slate-200 pt-4 text-sm text-slate-600 print:break-inside-avoid">
            <span className="text-xs uppercase tracking-wider text-slate-500">Preparado por </span>
            {[comMarca.nome, comMarca.empresa, comMarca.contato].filter(Boolean).join(" · ")}
          </div>
        )}
        <p className="mt-6 text-xs leading-relaxed text-slate-500">
          {comMarca && "Feito com Expert Flow. "}Estimativa a partir de tempos, volumes e custos informados pela equipe do cliente. Sem reajuste ou inflação. {r.premissaInvestimento}
        </p>
      </section>
      )}

      <div className="relatorio-corpo space-y-10 p-12 max-sm:p-5 print:space-y-6 print:p-0">
        {/* ---------- Sumário executivo ---------- */}
        {ver("sumario") && (
        <Secao n={num()} titulo="Sumário executivo">
          {/* Reflow (WCAG 1.4.10): em tela estreita quem rola é a tabela, não a página. */}
          <div className="overflow-x-auto print:overflow-visible" tabIndex={0} role="region" aria-label="Quadro executivo, role para o lado em telas estreitas">
            <table aria-label={`Quadro executivo · ${tituloCenarios}`} data-testid="quadro-executivo" className="w-full text-sm tabular-nums max-sm:text-micro max-sm:[&_:is(td,th):not(:first-child)]:whitespace-nowrap max-sm:[&_:is(td,th):not(:first-child)]:pl-1.5 max-sm:[&_th]:text-micro max-sm:[&_th]:tracking-normal">
              <thead>
                <tr className="border-b-2 border-slate-800 text-left text-xs uppercase tracking-wider text-slate-500">
                  <th scope="col" className="py-2 font-semibold">Indicador</th>
                  <th scope="col" className="py-2 text-right tabular-nums font-semibold">Atual</th>
                  {comp && <th scope="col" className="py-2 text-right tabular-nums font-semibold">Proposto</th>}
                  {comp && <th scope="col" className="py-2 text-right tabular-nums font-semibold">Variação</th>}
                </tr>
              </thead>
              <tbody>
                {r.linhas.map((l) => (
                  <tr key={l.rotulo} className={`border-b border-slate-200 ${l.total ? "bg-slate-50 font-semibold" : l.informativa ? "text-xs italic text-slate-600" : ""}`}>
                    <td className={l.informativa ? "py-2 pl-4" : "py-2"}>
                      {l.rotulo}
                      {l.total && r.pendencias.length > 0 && <span className="ml-1 text-amber-700" title="Subestimado: há custo incompleto">⚠</span>}
                    </td>
                    <td className="py-2 text-right tabular-nums">{formatar(l.atual, l.formato)}</td>
                    {comp && <td className="py-2 text-right tabular-nums">{formatar(l.proposto!, l.formato)}</td>}
                    {comp && (
                      <td className="py-2 text-right tabular-nums">
                        <Variacao l={l} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {comp && (
            <div className="mt-3 text-sm text-slate-700">
              <DecomposicaoEconomia pessoas={comp.economiaPessoasMensal} total={comp.resultadoLiquidoMensal} />
            </div>
          )}
          <GraficoComposicaoCustos atual={r.atual} proposto={comp?.proposto} />
          <GraficosDoFluxo fluxo={fluxo} cliente={cliente} c={comp} />
          <div className="mt-4 rounded-md border p-3">
            <ResumoTiposAtividade atual={fluxo.atual} proposto={fluxo.proposto} mostrarSugestoes={false} />
          </div>
          <ul className="mt-4 space-y-1.5 text-sm text-slate-700">
            {comp ? (
              <>
                <li>
                  Resultado líquido do Proposto: <strong>{formatarBRL(comp.resultadoLiquidoMensal, "mês")}</strong> (<strong>{formatarBRL(comp.resultadoLiquidoAnual, "ano")}</strong>).
                </li>
                <li>
                  {horas!.rotulo}: <strong>{formatarHoras(horas!.horas)}/mês</strong> ≈ {pessoasEmTempoIntegral(Math.abs(r.ftes!))} em tempo integral ({HORAS_FTE_MES} h/mês).
                </li>
                {(r.sistemasNovos.length > 0 || r.sistemasRemovidos.length > 0) && (
                  <li>
                    Sistemas: {r.sistemasNovos.length > 0 && <>entram {r.sistemasNovos.map((s) => s.nome).join(", ")}</>}
                    {r.sistemasNovos.length > 0 && r.sistemasRemovidos.length > 0 && "; "}
                    {r.sistemasRemovidos.length > 0 && <>saem {r.sistemasRemovidos.map((s) => s.nome).join(", ")}</>}.
                  </li>
                )}
              </>
            ) : (
              <li>O relatório mostra o custo do processo atual e onde estão as oportunidades.</li>
            )}
          </ul>
        </Secao>
        )}

        {/* ---------- Oportunidades ---------- */}
        {ver("oportunidades") && (
        <Secao n={num()} titulo="Oportunidades priorizadas" semQuebra={r.oportunidades.length <= 8}>
          {r.oportunidades.length < r.totalManuaisHibridas && (
            <p className="mb-2 text-sm text-slate-700" data-testid="recorte-oportunidades">
              {r.oportunidades.length} de {r.totalManuaisHibridas} atividades manuais ou híbridas, por ordem de prioridade.
            </p>
          )}
          {r.oportunidades.length ? (
            <div className="overflow-x-auto print:overflow-visible">
              <table aria-label="Oportunidades por atividade" data-testid="tabela-oportunidades" className="w-full text-sm tabular-nums">
                <thead>
                  <tr className="border-b-2 border-slate-800 text-left text-xs uppercase tracking-wider text-slate-500">
                    <th scope="col" className="w-8 py-2 pr-3 font-semibold">#</th>
                    <th scope="col" className="py-2 font-semibold">Atividade (Atual)</th>
                    <th scope="col" className="whitespace-nowrap px-3 py-2 text-right tabular-nums font-semibold">Custo/mês</th>
                    <th scope="col" className="whitespace-nowrap px-3 py-2 text-right tabular-nums font-semibold">Vezes/mês</th>
                    <th scope="col" className="whitespace-nowrap px-3 py-2 text-right tabular-nums font-semibold">Prioridade</th>
                    {comp && <th scope="col" className="py-2 pl-4 font-semibold">No Proposto</th>}
                  </tr>
                </thead>
                <tbody>
                  {r.oportunidades.map((o, i) => (
                    <tr key={o.id} className="border-b border-slate-200 align-top">
                      <td className="py-2 pr-3 text-slate-500">{i + 1}</td>
                      <td className="py-2">
                        {o.nome}{" "}
                        <span className="text-xs text-slate-500">· {INFO_TIPO_ATIVIDADE[o.tipo].rotulo} · <span data-testid="modo-oportunidade">Modo: {INFO_MODO[o.modo].rotulo}</span></span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{o.completo ? formatarBRL(o.mensal) : <span className="text-amber-700">⚠ incompleto</span>}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatarNumero(o.frequenciaMensal)}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{o.pontuacao}/100</td>
                      {comp && (
                        <td className="py-2 pl-4 text-slate-700">
                          {o.noProposto?.situacao === "removida" ? (
                            <span className="text-economia">Eliminada</span>
                          ) : o.noProposto?.situacao === "mantida" ? (
                            <>
                              {INFO_TIPO_ATIVIDADE[o.noProposto.tipo].rotulo} · {formatarBRL(o.noProposto.mensal)}
                              {o.noProposto.reducao > 0.005 && <span className="text-economia"> (↓ {formatarBRL(o.noProposto.reducao)})</span>}
                            </>
                          ) : null}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-slate-600">Nenhuma oportunidade identificada no cenário Atual.</p>
          )}
          <p className="mt-2 text-xs text-slate-500">{REGRA_OPORTUNIDADES}</p>
        </Secao>
        )}

        {/* ---------- Atenção ---------- */}
        {ver("atencao") && (
        <Secao n={num()} titulo="Pontos de atenção">
          {r.pendencias.length > 0 ? (
            <div data-testid="relatorio-incompletas" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-medium">
                ⚠ Total subestimado: {contarPendencias(r.pendencias, true)} com custo incompleto. O custo delas não está completo nos valores deste relatório.
              </p>
              <ul className="mt-2 list-disc space-y-0.5 pl-5">
                {r.pendencias.map((p, i) => (
                  <li key={i}>
                    {p.nome}
                    {comp ? ` (${p.cenario === "atual" ? "Atual" : "Proposto"})` : ""} — {p.texto.toLowerCase()}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p data-testid="relatorio-completo" className="text-sm text-slate-700">✓ Todas as atividades têm tempo, frequência e custo/hora: os custos das atividades estão completos.</p>
          )}
          {avisosSub.length > 0 && (
            <ul className="mt-3 list-disc pl-5 text-sm text-amber-800">
              {avisosSub.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          )}
          {/* Teste de 23/12: o relatório dizia "tudo completo" com avisos abertos no app e equipamento fora do total. */}
          {r.equipamentosSemVinculo.length > 0 && (
            <div data-testid="relatorio-equipamento-sem-vinculo" className="mt-3 text-sm text-amber-900">
              <p className="font-medium">Equipamentos cadastrados que não entram no total, porque nenhuma atividade usa:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {r.equipamentosSemVinculo.map((e) => <li key={e.nome}>{e.nome}: {formatarBRL(e.mensal, "mês")}</li>)}
              </ul>
            </div>
          )}
          {r.avisosAbertos.length > 0 && (
            <div data-testid="relatorio-avisos-abertos" className="mt-3 text-sm text-slate-700">
              <p className="font-medium">{plural(r.avisosAbertos.length, "ponto do desenho ainda aberto", "pontos do desenho ainda abertos")}:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {r.avisosAbertos.map((a, i) => (
                  <li key={i}>{a.texto}{comp ? ` (${a.cenario === "atual" ? "Atual" : "Proposto"})` : ""}</li>
                ))}
              </ul>
            </div>
          )}
        </Secao>
        )}

        {/* ---------- Detalhamento ---------- */}
        {ver("fluxoAtual") && (
        <Secao n={num()} titulo={fluxo.proposto ? "Fluxo atual" : "Fluxo"} quebraAntes paisagem>
          <DesenhoExportavel nome={fluxo.nome} cenario="atual"><DesenhoFluxo cenario={fluxo.atual} cliente={cliente} /></DesenhoExportavel>
          <DetalheDesenho cenario={fluxo.atual} cliente={cliente} />
        </Secao>
        )}
        {ver("custosAtual") && (
        <Secao n={num()} titulo={fluxo.proposto ? "Custos — cenário atual" : "Custos"} custos>
          <div className="overflow-x-auto print:overflow-visible">
            <TabelaCustos cenario={fluxo.atual} cliente={cliente} />
          </div>
          <div className="mt-6">
            <AnaliseFluxo cenario={fluxo.atual} cliente={cliente} somenteCustoPorModo />
          </div>
        </Secao>
        )}
        {fluxo.proposto && (
          <>
            {ver("fluxoProposto") && (
        <Secao n={num()} titulo="Fluxo proposto" quebraAntes paisagem>
              <DesenhoExportavel nome={fluxo.nome} cenario="proposto"><DesenhoFluxo cenario={fluxo.proposto} cliente={cliente} /></DesenhoExportavel>
          <DetalheDesenho cenario={fluxo.proposto} cliente={cliente} />
            </Secao>
        )}
            {ver("custosProposto") && (
        <Secao n={num()} titulo="Custos — cenário proposto" custos>
              <div className="overflow-x-auto print:overflow-visible">
                <TabelaCustos cenario={fluxo.proposto} cliente={cliente} />
              </div>
              <div className="mt-6">
                <AnaliseFluxo cenario={fluxo.proposto} cliente={cliente} somenteCustoPorModo />
              </div>
            </Secao>
        )}
            {ver("comparativo") && (
        <Secao n={num()} titulo="Comparativo por atividade" quebraAntes>
              <Comparativo fluxo={fluxo} cliente={cliente} mostrarGraficos={!ver("sumario")} tituloComo="h3" />
            </Secao>
        )}
          </>
        )}

        {ver("premissas") && (
        <Secao n={num()} titulo="Premissas e metodologia">
          <div className="premissas-relatorio">
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700 print:space-y-0">
            <li>{REGRA_PESSOAS}</li>
            <li>{REGRA_SISTEMAS}</li>
            <li>{REGRA_EQUIPAMENTOS}</li>
            <li>{REGRA_ANTIDUPLICIDADE}</li>
            <li>Decisões não dividem custos: cada atividade mantém sua frequência mensal. Início, Fim, Decisão e Fase não têm custo próprio.</li>
            <li>
              Subprocessos somam pessoas e uso uma vez por fluxo referenciado, {comp ? "no mesmo cenário (ou Atual se não houver Proposto)." : "no cenário Atual."} A mensalidade de cada sistema conta uma única vez no fluxo, mesmo que apareça também nos subprocessos.
            </li>
            <li>Tempos e volumes mensais informados pela equipe do cliente. Valores sem reajuste ou inflação. {r.premissaInvestimento} Pessoa em tempo integral = {HORAS_FTE_MES} h/mês, a mesma base do cálculo do custo/hora dos cargos.</li>
            {taxasPorCargo && cargosUsados.length > 0 && <li>Custo/hora por cargo: {cargosUsados.map((c) => `${c.nome} ${formatarBRL(c.custoHora)}`).join("; ")}.</li>}
            {manuais.length > 0 && <li>Atividades com custo/hora definido manualmente: {manuais.join("; ")}.</li>}
            {r.pendencias.length > 0 && (
              <li data-testid="premissa-incompletas">
                Itens com custo incompleto (o total está subestimado; não é R$ 0 de verdade):{" "}
                {r.pendencias.map((p) => `${p.nome}${comp ? ` (${p.cenario === "atual" ? "Atual" : "Proposto"})` : ""} — ${p.texto.toLowerCase()}`).join("; ")}.
              </li>
            )}
          </ul>
          {editorPremissas}
          {fluxo.premissas.trim() && (
            <div className={editorPremissas ? "hidden print:block" : ""}>
              <h3 className="mt-4 text-sm font-semibold text-slate-700">Observações do consultor</h3>
              <p data-testid="premissas-consultor" className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{fluxo.premissas}</p>
            </div>
          )}
          </div>
        </Secao>
        )}

        <footer className="rodape-relatorio border-t border-slate-200 pt-3 text-xs text-slate-500">
          <NotaTiposInferidos
            atual={ver("sumario") || ver("fluxoAtual") || ver("custosAtual") ? fluxo.atual : undefined}
            proposto={ver("sumario") || ver("fluxoProposto") || ver("custosProposto") ? fluxo.proposto : undefined}
          />
          Gerado com Expert Flow v{versaoApp} · {data}
          {somenteLeitura && " · Visão compartilhada somente leitura"}
        </footer>
      </div>
    </article>
  );
}

function Secao({ n, titulo, children, quebraAntes = false, paisagem = false, semQuebra = false, custos = false }: { n: number; titulo: string; children: ReactNode; quebraAntes?: boolean; paisagem?: boolean; semQuebra?: boolean; custos?: boolean }) {
  return (
    <section className={`${quebraAntes ? "quebra-antes print:break-before-page" : ""} ${custos ? "secao-custos" : ""} ${paisagem ? "secao-paisagem" : ""} ${semQuebra ? "print:break-inside-avoid" : ""}`}>
      <h2 className="mb-4 flex items-baseline gap-3 border-b border-slate-200 pb-2 text-lg font-semibold tracking-tight">
        <span className="text-sm font-semibold tabular-nums text-economia">{String(n).padStart(2, "0")}</span>
        {titulo}
      </h2>
      {children}
    </section>
  );
}

/** "1 atividade está" / "2 atividades e 1 equipamento estão" — pendências de equipamentos têm nome "Equipamento: …". */
function contarPendencias(pendencias: { nome: string; quantidade?: number }[], comVerbo: boolean): string {
  const eq = pendencias.filter((p) => p.nome.startsWith("Equipamento: ")).length;
  const at = pendencias.reduce((soma, p) => soma + (p.quantidade ?? 1), 0) - eq;
  const partes = [
    at > 0 ? (at === 1 ? "1 atividade" : `${at} atividades`) : "",
    eq > 0 ? (eq === 1 ? "1 equipamento" : `${eq} equipamentos`) : "",
  ].filter(Boolean);
  const texto = partes.join(" e ");
  return comVerbo ? `${texto} ${at + eq === 1 ? "está" : "estão"}` : texto;
}
