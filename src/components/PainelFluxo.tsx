"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { contarIncompletas, rankingCusto, resumoCenario, type ResumoCenario } from "@/lib/custos";
import { plural, formatarBRL, formatarHoras, formatarNumero } from "@/lib/formato";
import { useBlueprint } from "@/lib/store";
import type { Cenario, Cliente, Fluxo } from "@/lib/tipos";
import { economiaDoProposto } from "@/lib/painel-fluxo";
import AnaliseFluxo from "./AnaliseFluxo";
import ResumoTiposAtividade from "./ResumoTiposAtividade";
import SugestoesAutomacao from "./SugestoesAutomacao";
import LogoSistema from "./LogoSistema";
import { REGRA_SUBPROCESSOS, REGRA_ANTIDUPLICIDADE, REGRA_EQUIPAMENTOS, REGRA_PESSOAS, REGRA_SISTEMAS } from "./textos";
import { nomesOutrosFluxos, outrosFluxosPorSistema, textoCompartilhamento } from "@/lib/bloco5-painel";
import { custoRecurso } from "@/lib/recursos";

/** Painel do fluxo: totais de pessoas, horas, sistemas e ranking das atividades mais caras. */
export default function PainelFluxo({
  cenario,
  cliente,
  titulo,
  fluxo,
  pedidoAnalise,
}: {
  cenario: Cenario;
  cliente: Cliente;
  titulo: string;
  pedidoAnalise: number;
  fluxo: Fluxo;
}) {
  const selecionar = useBlueprint((s) => s.selecionar);
  const analise = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!pedidoAnalise || !analise.current) return;
    analise.current.open = true;
    analise.current.querySelector("summary")?.focus();
  }, [pedidoAnalise]);
  const compartilhados = outrosFluxosPorSistema(cliente, fluxo.id);
  const r = resumoCenario(cenario, cliente);
  const incompletas = contarIncompletas(r);
  const economia = fluxo.proposto
    ? economiaDoProposto(resumoCenario(fluxo.atual, cliente).totalMensal, resumoCenario(fluxo.proposto, cliente).totalMensal)
    : null;
  const aberto: "atual" | "proposto" = fluxo.proposto && fluxo.proposto === cenario ? "proposto" : "atual";

  return (
    <div className="min-w-0 p-6 space-y-5 text-sm [&_h2]:break-words [&_h3]:break-words [&_summary]:break-words">
      <div>
        <h2 className="font-semibold">Painel do fluxo</h2>
        <div className="text-xs text-gray-500">
          {titulo} · clique numa atividade para editar
        </div>
      </div>

      <section className="rounded-xl bg-blue-600 p-4 text-white" aria-label="Custo total mensal">
        <div className="text-xs text-blue-100">Total / mês</div>
        <div className="mt-1 overflow-x-auto numero-heroi whitespace-nowrap">{formatarBRL(r.totalMensal)}</div>
      </section>

      {economia && (
        <section className={`text-xs ${economia.mensal > 0 ? "text-economia" : economia.mensal < 0 ? "text-red-700" : "text-gray-500"}`}>
          <h3>{economia.mensal < 0 ? "Aumento com o Proposto" : "Economia com o Proposto"}</h3>
          {/* Quebra em linhas em vez de truncar (painel estreito, valores grandes). */}
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-base font-semibold tabular-nums">
            <span className="whitespace-nowrap">{formatarBRL(Math.abs(economia.mensal), "mês")}</span>
            <span className="text-xs font-normal">{economia.percentual === null ? "Percentual sem base no Atual" : `${formatarNumero(Math.abs(Math.round(economia.percentual)))}% do Atual`}</span>
          </p>
          <p className="mt-1 whitespace-normal break-words leading-snug text-gray-500" data-testid="economia-legenda">
            Comparação Atual → Proposto, incluindo subprocessos
          </p>
        </section>
      )}

      {incompletas > 0 && (
        <p className="flex items-start gap-1.5 rounded-md bg-amber-50 p-2 text-xs text-amber-800 ring-1 ring-amber-200" data-testid="aviso-incompletas">
          <AlertTriangle size={13} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            Total subestimado: {plural(incompletas, "atividade sem", "atividades sem")} dados completos de custo (tempo, frequência ou custo/hora).{incompletas > r.etapasIncompletas.length && " Há pendências em subprocessos."}
          </span>
        </p>
      )}
      {r.recursosIncompletos.length > 0 && (
        <p className="flex items-start gap-1.5 rounded-md bg-amber-50 p-2 text-xs text-amber-800 ring-1 ring-amber-200" data-testid="aviso-equipamentos-incompletos">
          <AlertTriangle size={13} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            Total subestimado: {plural(r.recursosIncompletos.length, "equipamento sem", "equipamentos sem")} horas previstas ou custo/hora (contam R$ 0). Complete em Equipamentos.
          </span>
        </p>
      )}

      <div className="rounded-lg border p-3">
        <ResumoTiposAtividade atual={fluxo.atual} proposto={fluxo.proposto} />
      </div>

      <details open className="rounded-lg border p-3">
        <summary className="cursor-pointer font-medium focus-visible:ring-2 focus-visible:ring-blue-500">Atividades e custos</summary>
        <RankingCusto
          key={aberto}
          fluxo={fluxo}
          cliente={cliente}
          aberto={aberto}
          resumoAberto={r}
          onAbrir={(nome, id) =>
            selecionar(nome === aberto ? { etapaSelecionadaId: id } : { cenario: nome, visao: "desenho", etapaSelecionadaId: id })
          }
        />

      </details>

      <details ref={analise} className="rounded-lg border p-3">
        <summary className="cursor-pointer font-medium focus-visible:ring-2 focus-visible:ring-blue-500">Análise e sugestões</summary>
        <SugestoesAutomacao fluxo={fluxo} cliente={cliente} />

        <AnaliseFluxo cenario={cenario} cliente={cliente} compacto />

      </details>

      <details className="text-xs text-gray-600 rounded-lg border p-3">
        <summary className="cursor-pointer font-medium">{r.recursosConsolidados.length > 0 ? "Pessoas, sistemas, equipamentos e indicadores" : "Pessoas, sistemas e indicadores"}</summary>
        <div className="mt-3 space-y-4">
          <dl className="grid grid-cols-2 gap-3">
            <Kpi rotulo="Total / ano" valor={formatarBRL(r.totalAnual)} />
            <Kpi rotulo="Horas / mês" valor={formatarHoras(r.horasMes)} />
            <Kpi rotulo="Pessoas / mês" valor={formatarBRL(r.pessoasMensal)} />
            <Kpi rotulo="Sistemas / mês" valor={formatarBRL(r.sistemasMensal + r.usoMensal)} />
            {r.recursosConsolidados.length > 0 && <Kpi rotulo="Equipamentos / mês" valor={formatarBRL(r.equipamentosMensal)} />}
            <Kpi rotulo="Atividades" valor={formatarNumero(r.etapas.length)} />
          </dl>
          {r.subprocessosMensal > 0 && (
            <p>Inclui subprocessos: {formatarBRL(r.subprocessosMensal, "mês")}</p>
          )}
          <section>
            <h3 className="font-medium mb-1">Sistemas do fluxo</h3>
            <p className="mb-2 text-gray-500">Mensalidade: 1× por fluxo e 1× na visão do cliente. Uso em Atual ou Proposto, incluindo subprocessos.</p>
            {r.sistemasConsolidados.length === 0 ? (
              <p className="text-gray-500">
                Nenhum sistema marcado nas atividades.
              </p>
            ) : (
              <ul className="space-y-1">
                {r.sistemasConsolidados.map((s) => (
                  <li key={s.id} className="flex items-center gap-2">
                    <LogoSistema sistema={s} tamanho={16} />
                    <span className="min-w-0 mr-auto">
                      <span className="block break-words">{s.nome}</span>
                      <span className="block text-gray-500" title={nomesOutrosFluxos(cliente, fluxo.id, s.id).join(", ")}>{textoCompartilhamento(compartilhados.get(s.id) ?? 0)}<span className="block">No total do cliente a mensalidade conta 1×</span></span>
                    </span>
                    <span className="whitespace-nowrap">
                      {formatarBRL(s.custoMensal, "mês")}
                    </span>
                  </li>
                ))}
                <li className="flex justify-between border-t pt-1">
                  <span>{r.subprocessos.length > 0 ? "Mensal (1× por sistema, inclui subprocessos)" : "Mensal deste fluxo (1×)"}</span>
                  <span>
                    {formatarBRL(r.sistemasMensal)}
                  </span>
                </li>
                <li className="flex justify-between">
                  <span>Por uso (inclui subprocessos)</span>
                  <span>{formatarBRL(r.usoMensal)}</span>
                </li>
              </ul>
            )}
          </section>
          {r.recursosConsolidados.length > 0 && (
            <section data-testid="equipamentos-fluxo">
              <h3 className="font-medium mb-1">Equipamentos do fluxo</h3>
              <ul className="space-y-1">
                {r.recursosConsolidados.map((x) => {
                  const c = custoRecurso(x);
                  return (
                    <li key={x.id} className="flex items-center gap-2" title={c.estado === "completo" ? undefined : c.texto}>
                      <span className="min-w-0 break-words [hyphens:none] mr-auto" title={x.nome}>{x.nome}</span>
                      <span className={`whitespace-nowrap tabular-nums ${c.estado === "completo" ? "" : "text-amber-700"}`}>
                        {c.estado === "completo" ? `${formatarBRL(c.mensal, "mês")}` : "R$ 0 · incompleto"}
                      </span>
                    </li>
                  );
                })}
                <li className="flex justify-between border-t pt-1">
                  <span>{r.subprocessos.length > 0 ? "Estimado (1× por equipamento, inclui subprocessos)" : "Estimado deste fluxo (1×)"}</span>
                  <span className="tabular-nums">{formatarBRL(r.equipamentosMensal)}</span>
                </li>
              </ul>
            </section>
          )}
        </div>
      </details>

      <details className="text-xs text-gray-600">
        <summary className="cursor-pointer">Como calculamos</summary>
        <p className="mt-1">{REGRA_PESSOAS}</p>
        <p className="mt-1">{REGRA_SUBPROCESSOS}</p>
        <p className="mt-1">{REGRA_SISTEMAS}</p>
        <p className="mt-1">{REGRA_EQUIPAMENTOS}</p>
        <p className="mt-1">{REGRA_ANTIDUPLICIDADE}</p>
        <p className="mt-1">
          Total do fluxo = pessoas + sistemas por uso + sistemas mensais + equipamentos,
          incluindo os subprocessos. O ranking compara só atividades (pessoas + uso).
        </p>
      </details>
    </div>
  );
}

const TOPO = 5;

/** Ranking das atividades por custo mensal, no cenário aberto ou no outro (Atual/Proposto). */
function RankingCusto({
  fluxo,
  cliente,
  aberto,
  resumoAberto,
  onAbrir,
}: {
  fluxo: Fluxo;
  cliente: Cliente;
  aberto: "atual" | "proposto";
  resumoAberto: ResumoCenario;
  onAbrir: (cenario: "atual" | "proposto", id: string) => void;
}) {
  const [escolha, setEscolha] = useState<"atual" | "proposto" | null>(null);
  const [todas, setTodas] = useState(false);
  const nome = fluxo.proposto ? (escolha ?? aberto) : "atual";
  const r =
    nome === aberto
      ? resumoAberto
      : resumoCenario(nome === "proposto" && fluxo.proposto ? fluxo.proposto : fluxo.atual, cliente);
  // Atividades + rollup de cada subprocesso (custo total do fluxo apontado).
  const ranking = rankingCusto(r);
  const maior = ranking[0]?.mensal || 1;
  const lista = todas ? ranking : ranking.slice(0, TOPO);
  const aba = (n: "atual" | "proposto", rotulo: string) => (
    <button
      aria-pressed={nome === n}
      onClick={() => setEscolha(n)}
      title={`Ranking do cenário ${rotulo}`}
      className={`rounded-md px-2 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${nome === n ? "bg-white text-blue-700 font-medium shadow-sm" : "text-gray-500 hover:text-gray-800"}`}
    >
      {rotulo}
    </button>
  );

  return (
    <section className="text-xs" aria-label="Ranking de custo das atividades" data-testid="ranking-custo">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-medium text-gray-700">Ranking de custo / mês</h3>
        {fluxo.proposto && (
          <div role="group" aria-label="Cenário do ranking" className="flex rounded-md bg-gray-100 p-0.5">
            {aba("atual", "Atual")}
            {aba("proposto", "Proposto")}
          </div>
        )}
      </div>
      {ranking.length === 0 ? (
        <p className="text-gray-500">Nenhuma atividade ainda.</p>
      ) : (
        <ol className="space-y-1.5">
          {lista.map((e, i) => {
            const sub = e.tipo === "subprocesso";
            // Atividade incompleta esconde o valor; subprocesso mostra o rollup e sinaliza se está subestimado.
            const ok = sub || e.situacao.estado === "completo";
            const alerta = sub ? (e.incompletas > 0 ? `Subestimado: ${e.incompletas} atividade${e.incompletas > 1 ? "s" : ""} incompleta${e.incompletas > 1 ? "s" : ""} no subprocesso` : "") : e.situacao.texto;
            return (
              <li key={e.id} data-tipo={e.tipo}>
                <button
                  onClick={() => onAbrir(nome, e.id)}
                  title={
                    sub
                      ? `Subprocesso "${e.nome}": total do fluxo apontado${alerta ? `. ${alerta}` : ""}`
                      : ok
                        ? `Abrir "${e.nome}"`
                        : `${alerta} — abrir "${e.nome}" para completar`
                  }
                  className="w-full rounded-md text-left hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <div className="flex justify-between gap-2">
                    <span className="min-w-0 break-words [hyphens:none] text-gray-700">
                      <span className="tabular-nums text-gray-500">{i + 1}.</span>{" "}
                      {sub && <span className="mr-1 rounded-md bg-gray-100 px-1 text-micro text-gray-600">Subprocesso</span>}
                      {e.nome}
                    </span>
                    {ok ? (
                      <span className="flex items-center gap-1 font-medium whitespace-nowrap tabular-nums text-gray-800">
                        {alerta && <AlertTriangle size={11} aria-label={alerta} className="text-amber-600" />}
                        {formatarBRL(e.mensal)}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 whitespace-nowrap text-amber-700">
                        <AlertTriangle size={11} aria-hidden="true" />
                        {alerta}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 h-1 rounded-md bg-gray-100">
                    <div
                      className={`h-1 rounded-md ${ok ? "bg-blue-500" : "bg-amber-400"}`}
                      style={{ width: `${Math.max(0, (e.mensal / maior) * 100)}%` }}
                    />
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {ranking.length > TOPO && (
        <button
          onClick={() => setTodas((v) => !v)}
          className="mt-2 text-blue-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          {todas ? "Mostrar só as 5 maiores" : `Ver todas (${ranking.length})`}
        </button>
      )}
    </section>
  );
}

function Kpi({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <dt className="text-gray-500">{rotulo}</dt>
      <dd className="mt-0.5 font-medium text-gray-700 tabular-nums">{valor}</dd>
    </div>
  );
}
