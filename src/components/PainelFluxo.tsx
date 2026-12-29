"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { contarIncompletas, rankingCusto, resumoCenario, type ResumoCenario } from "@/lib/custos";
import { plural, formatarHoras, formatarNumero } from "@/lib/formato";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { localizarSituacao, nomeCalculado } from "@/lib/i18n/calculo";
import { useI18n } from "./IdiomaProvider";
import { useBlueprint } from "@/lib/store";
import type { Cenario, Cliente, Fluxo } from "@/lib/tipos";
import { economiaDoProposto } from "@/lib/painel-fluxo";
import AnaliseFluxo from "./AnaliseFluxo";
import ResumoTiposAtividade from "./ResumoTiposAtividade";
import SugestoesAutomacao from "./SugestoesAutomacao";
import LogoSistema from "./LogoSistema";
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
  const { t } = useI18n();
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
        <h2 className="font-semibold">{t("comum.painelFluxo")}</h2>
        <div className="text-xs text-gray-500">
          {titulo} · {t("fluxoPainel.cliqueEditar")}
        </div>
      </div>

      <section className="rounded-xl bg-blue-600 p-4 text-white" aria-label={t("fluxoPainel.totalMensal")}>
        <div className="text-xs text-white">{t("fluxoPainel.totalMes")}</div>
        <div className="mt-1 overflow-x-auto numero-heroi whitespace-nowrap">{formatarBRL(r.totalMensal)}</div>
      </section>

      {economia && (
        <section className={`text-xs ${economia.mensal > 0 ? "text-economia" : economia.mensal < 0 ? "text-red-700" : "text-gray-500"}`}>
          <h3>{economia.mensal < 0 ? t("fluxoPainel.aumento") : t("fluxoPainel.economia")}</h3>
          {/* Quebra em linhas em vez de truncar (painel estreito, valores grandes). */}
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-base font-semibold tabular-nums">
            <span className="whitespace-nowrap">{formatarBRL(Math.abs(economia.mensal), "mês")}</span>
            <span className="text-xs font-normal">{economia.percentual === null ? t("fluxoPainel.semBase") : `${formatarNumero(Math.abs(Math.round(economia.percentual)))}% ${t("fluxoPainel.doAtual")}`}</span>
          </p>
          <p className="mt-1 whitespace-normal break-words leading-snug text-gray-500" data-testid="economia-legenda">
            {t("fluxoPainel.comparacao")}
          </p>
        </section>
      )}

      {incompletas > 0 && (
        <p className="flex items-start gap-1.5 rounded-md bg-amber-50 p-2 text-xs text-amber-800 ring-1 ring-amber-200" data-testid="aviso-incompletas">
          <AlertTriangle size={13} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            {t("fluxoPainel.subestimado")}: {plural(incompletas, t("fluxoPainel.atividadeSem"), t("fluxoPainel.atividadesSem"))} {t("fluxoPainel.dadosCompletos")}{incompletas > r.etapasIncompletas.length && ` ${t("fluxoPainel.pendenciasSub")}`}
          </span>
        </p>
      )}
      {r.recursosIncompletos.length > 0 && (
        <p className="flex items-start gap-1.5 rounded-md bg-amber-50 p-2 text-xs text-amber-800 ring-1 ring-amber-200" data-testid="aviso-equipamentos-incompletos">
          <AlertTriangle size={13} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            {t("fluxoPainel.subestimado")}: {plural(r.recursosIncompletos.length, t("fluxoPainel.equipamentoSem"), t("fluxoPainel.equipamentosSem"))} {t("fluxoPainel.horasPrevistas")}
          </span>
        </p>
      )}

      <div className="rounded-lg border p-3">
        <ResumoTiposAtividade atual={fluxo.atual} proposto={fluxo.proposto} />
      </div>

      <details open className="rounded-lg border p-3">
        <summary className="cursor-pointer font-medium focus-visible:ring-2 focus-visible:ring-blue-500">{t("fluxoPainel.atividadesCustos")}</summary>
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
        <summary className="cursor-pointer font-medium focus-visible:ring-2 focus-visible:ring-blue-500">{t("fluxoPainel.analise")}</summary>
        <SugestoesAutomacao fluxo={fluxo} cliente={cliente} />

        <AnaliseFluxo cenario={cenario} cliente={cliente} compacto />

      </details>

      <details className="text-xs text-gray-600 rounded-lg border p-3">
        <summary className="cursor-pointer font-medium">{r.recursosConsolidados.length > 0 ? t("fluxoPainel.indicadoresEquip") : t("fluxoPainel.indicadores")}</summary>
        <div className="mt-3 space-y-4">
          <dl className="grid grid-cols-2 gap-3">
            <Kpi rotulo={t("fluxoPainel.totalAno")} valor={formatarBRL(r.totalAnual)} />
            <Kpi rotulo={t("fluxoPainel.horasMes")} valor={formatarHoras(r.horasMes)} />
            <Kpi rotulo={t("fluxoPainel.pessoasMes")} valor={formatarBRL(r.pessoasMensal)} />
            <Kpi rotulo={t("fluxoPainel.sistemasMes")} valor={formatarBRL(r.sistemasMensal + r.usoMensal)} />
            {r.recursosConsolidados.length > 0 && <Kpi rotulo={t("fluxoPainel.equipamentosMes")} valor={formatarBRL(r.equipamentosMensal)} />}
            <Kpi rotulo={t("painel.atividades")} valor={formatarNumero(r.etapas.length)} />
          </dl>
          {r.subprocessosMensal > 0 && (
            <p>{t("fluxoPainel.incluiSub")}: {formatarBRL(r.subprocessosMensal, "mês")}</p>
          )}
          <section>
            <h3 className="font-medium mb-1">{t("fluxoPainel.sistemasFluxo")}</h3>
            <p className="mb-2 text-gray-500">{t("fluxoPainel.regraMensalidade")}</p>
            {r.sistemasConsolidados.length === 0 ? (
              <p className="text-gray-500">
                {t("fluxoPainel.nenhumSistema")}
              </p>
            ) : (
              <ul className="space-y-1">
                {r.sistemasConsolidados.map((s) => (
                  <li key={s.id} className="flex items-center gap-2">
                    <LogoSistema sistema={s} tamanho={16} />
                    <span className="min-w-0 mr-auto">
                      <span className="block break-words">{s.nome}</span>
                      <span className="block text-gray-500" title={nomesOutrosFluxos(cliente, fluxo.id, s.id).join(", ")}>{textoCompartilhamento(compartilhados.get(s.id) ?? 0)}<span className="block">{t("fluxoPainel.totalClienteUmaVez")}</span></span>
                    </span>
                    <span className="whitespace-nowrap">
                      {formatarBRL(s.custoMensal, "mês")}
                    </span>
                  </li>
                ))}
                <li className="flex justify-between border-t pt-1">
                  <span>{r.subprocessos.length > 0 ? t("fluxoPainel.mensalSub") : t("fluxoPainel.mensalFluxo")}</span>
                  <span>
                    {formatarBRL(r.sistemasMensal)}
                  </span>
                </li>
                <li className="flex justify-between">
                  <span>{t("fluxoPainel.porUso")}</span>
                  <span>{formatarBRL(r.usoMensal)}</span>
                </li>
              </ul>
            )}
          </section>
          {r.recursosConsolidados.length > 0 && (
            <section data-testid="equipamentos-fluxo">
              <h3 className="font-medium mb-1">{t("fluxoPainel.equipamentosFluxo")}</h3>
              <ul className="space-y-1">
                {r.recursosConsolidados.map((x) => {
                  const c = custoRecurso(x);
                  return (
                    <li key={x.id} className="flex items-center gap-2" title={c.estado === "completo" ? undefined : c.texto}>
                      <span className="min-w-0 break-words [hyphens:none] mr-auto" title={x.nome}>{x.nome}</span>
                      <span className={`whitespace-nowrap tabular-nums ${c.estado === "completo" ? "" : "text-amber-700"}`}>
                        {c.estado === "completo" ? `${formatarBRL(c.mensal, "mês")}` : `R$ 0 · ${t("lente.incompleta")}`}
                      </span>
                    </li>
                  );
                })}
                <li className="flex justify-between border-t pt-1">
                  <span>{r.subprocessos.length > 0 ? t("fluxoPainel.estimadoSub") : t("fluxoPainel.estimadoFluxo")}</span>
                  <span className="tabular-nums">{formatarBRL(r.equipamentosMensal)}</span>
                </li>
              </ul>
            </section>
          )}
        </div>
      </details>

      <details className="text-xs text-gray-600">
        <summary className="cursor-pointer">{t("fluxoPainel.comoCalculamos")}</summary>
        <p className="mt-1">{t("regra.pessoas")}</p>
        <p className="mt-1">{t("regra.subprocessos")}</p>
        <p className="mt-1">{t("regra.sistemas")}</p>
        <p className="mt-1">{t("regra.equipamentos")}</p>
        <p className="mt-1">{t("regra.antiduplicidade")}</p>
        <p className="mt-1">
          {t("fluxoPainel.formulaTotal")}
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
  const { t } = useI18n();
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
      title={t("fluxoPainel.rankingCenario", { cenario: rotulo })}
      className={`rounded-md px-2 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${nome === n ? "bg-white text-blue-700 font-medium shadow-sm" : "text-gray-600 hover:text-gray-800"}`}
    >
      {rotulo}
    </button>
  );

  return (
    <section className="text-xs" aria-label={t("fluxoPainel.rankingAria")} data-testid="ranking-custo">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-medium text-gray-700">{t("fluxoPainel.ranking")}</h3>
        {fluxo.proposto && (
          <div role="group" aria-label={t("fluxoPainel.cenarioRanking")} className="flex rounded-md bg-gray-100 p-0.5">
            {aba("atual", t("comum.atual"))}
            {aba("proposto", t("comum.proposto"))}
          </div>
        )}
      </div>
      {ranking.length === 0 ? (
        <p className="text-gray-500">{t("fluxoPainel.nenhumaAtividade")}</p>
      ) : (
        <ol className="space-y-1.5">
          {lista.map((e, i) => {
            const sub = e.tipo === "subprocesso";
            // Atividade incompleta esconde o valor; subprocesso mostra o rollup e sinaliza se está subestimado.
            const ok = sub || e.situacao.estado === "completo";
            const alerta = sub ? (e.incompletas > 0 ? `${t("fluxoPainel.subestimadoSub")}: ${plural(e.incompletas, t("sub.atividadeIncompleta"), t("sub.atividadesIncompletas"))} ${t("sub.noSubprocesso")}` : "") : localizarSituacao(e.situacao).texto;
            const nomeItem = nomeCalculado(e.nome);
            return (
              <li key={e.id} data-tipo={e.tipo}>
                <button
                  onClick={() => onAbrir(nome, e.id)}
                  title={
                    sub
                      ? `${t("fluxoPainel.totalApontado", { nome: nomeItem })}${alerta ? `. ${alerta}` : ""}`
                      : ok
                        ? `${t("sub.abrir")} "${nomeItem}"`
                        : `${alerta} — ${t("fluxoPainel.abrirCompletar", { nome: nomeItem })}`
                  }
                  className="w-full rounded-md text-left hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <div className="flex justify-between gap-2">
                    <span className="min-w-0 break-words [hyphens:none] text-gray-700">
                      <span className="tabular-nums text-gray-500">{i + 1}.</span>{" "}
                      {sub && <span className="mr-1 rounded-md bg-gray-100 px-1 text-micro text-gray-600">{t("elemento.subprocesso")}</span>}
                      {nomeItem}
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
          {todas ? t("fluxoPainel.so5") : `${t("fluxoPainel.verTodas")} (${ranking.length})`}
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
