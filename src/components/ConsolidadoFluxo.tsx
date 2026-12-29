"use client";

// v0.6.0 — Card minimalista do processo aberto: tempo total e custo/mês. Recolhível (1 linha).
// Bloco 4 — Atual destaca custo total; Proposto destaca economia (R$ e %) no topo.
// Sem Proposto: custo total em destaque,
// diagnóstico curto (mais cara, mais demorada, % por cargo e por sistema) e convite para criar o proposto.
// A3 — "Premissas do cálculo" (recolhível): custo/hora dos cargos usados (edita o cadastro Gente),
// frequências editáveis e o texto livre fluxo.premissas.
// Bloco 7 / 7.3: volume mensal do processo (ciclos) não tem campo no modelo — fica para quando houver (exige mudança de modelo).
// Pacote (a) / 2.1 — sem dados de custo nunca mostra "R$ 0" como resultado: "Sem dados de custo" +
// completude (X de N) + atalho "Preencher em lote" (abre a Tabela). Parcial: valor rotulado "parcial · X de N".
// Com decisões (losangos): aviso discreto de que a estimativa soma todos os ramos (sem % nas arestas — Bloco 4).
import DecomposicaoEconomia from "./DecomposicaoEconomia";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { EVENTO_RECOLHER_CONSOLIDADO } from "@/lib/visibilidade";
import { foco } from "@/lib/foco";
import { ChevronDown, ChevronUp } from "lucide-react";
import { type dadosConsolidado, type FatiaDiagnostico } from "@/lib/consolidado";
import { useBlueprint } from "@/lib/store";
import { MAXIMO } from "@/lib/limitesNumericos";
import CampoNumero from "./CampoNumero";
import FolhaCelular from "./FolhaCelular";
import { useCelular } from "./useCelular";
import ResumoTiposAtividade from "./ResumoTiposAtividade";
import { formatarDuracao, formatarHoras, formatarNumero, formatarPercentual, plural, variacaoDeCusto } from "@/lib/formato";
import { brl as formatarBRL, brlCanvas as formatarBRLCanvas } from "@/lib/i18n/formato";
import { useI18n } from "./IdiomaProvider";
import type { Cenario } from "@/lib/tipos";

function ConsolidadoFluxo({
  dados,
  cenario,
  outro,
  onCriarProposto,
  onCustoHoraCargo,
  premissas,
  onPremissas,
  onPreencherEmLote,
  onIrPara,
  editarFrequencia = true,
  estimativa = false,
}: {
  /** Habilitar apenas quando cenario for o cenário aberto no store. */
  editarFrequencia?: boolean;
  estimativa?: boolean;
  dados: ReturnType<typeof dadosConsolidado>;
  cenario: Cenario;
  outro?: { cenario: Cenario; nome: "atual" | "proposto" } | null;
  /** Sem Proposto: cria o cenário proposto como cópia do atual (criarProposto) e o abre. */
  onCriarProposto?: () => void;
  /** A3: grava o custo/hora no cadastro Gente do cliente (vale em todos os fluxos). */
  onCustoHoraCargo?: (cargoId: string, custoHora: number) => void;
  /** A3: texto livre do fluxo (fluxo.premissas), o mesmo do relatório. */
  premissas?: string;
  onPremissas?: (texto: string) => void;
  /** Pacote (a): atalho para a visão Tabela (mesmo controle "Tabela" da barra superior). */
  onPreencherEmLote?: () => void;
  /** UX-23: leva ao elemento no desenho (seleciona e centraliza). */
  onIrPara?: (elementoId: string) => void;
}) {
  const { t } = useI18n();
  const [aberto, setAberto] = useState(false);
  const selecionar = useBlueprint((s) => s.selecionar);
  const celular = useCelular();
  // Teste de 23/12: se o desenho não cabe livre do card, o canvas pede para o card recolher (uma linha).
  useEffect(() => {
    const recolher = () => setAberto(false);
    window.addEventListener(EVENTO_RECOLHER_CONSOLIDADO, recolher);
    return () => window.removeEventListener(EVENTO_RECOLHER_CONSOLIDADO, recolher);
  }, []);
  const pilula = useRef<HTMLButtonElement>(null);
  const fecharFolha = useCallback(() => {
    setAberto(false);
    pilula.current?.focus();
  }, []);
  const atualizarAtividadesEmLote = useBlueprint((s) => s.atualizarAtividadesEmLote);
  const [frequenciaLote, setFrequenciaLote] = useState<number | null>(null);
  const { frequencias, semFrequencia, c, diag, prem } = dados;
  const resumoTipos = (
    <details className="text-micro">
      <summary className="w-fit cursor-pointer select-none text-gray-600 hover:text-gray-900">{t("consolidado.tipos")}</summary>
      <div className="mt-1">
        <ResumoTiposAtividade
          atual={outro?.nome === "atual" ? outro.cenario : cenario}
          proposto={outro?.nome === "atual" ? cenario : outro?.cenario}
        />
      </div>
    </details>
  );
  if (c.atividades === 0) {
    return outro ? (
      <details open={aberto} className="w-56 rounded-lg border bg-white text-xs shadow-sm max-sm:w-auto max-sm:max-w-[11rem]">
        <summary className="cursor-pointer px-2 py-1.5 font-medium">{t("consolidado.titulo")}</summary>
        <div className="border-t px-2 py-1.5">{resumoTipos}</div>
      </details>
    ) : null;
  }
  const semDados = c.estadoDados === "sem-dados";
  const parcial = c.estadoDados === "parcial";
  const completude = `${c.preenchidas} ${t("consolidado.de")} ${c.atividades}`;
  const linha = (rotulo: string, valor: number, testid: string) => (
    <div className="flex justify-between gap-3" data-testid={testid}>
      <dt className="text-gray-500">{rotulo}</dt>
      <dd className={`tabular-nums ${semDados ? "text-gray-500" : "text-gray-800"}`}>{semDados ? "—" : formatarBRL(valor)}</dd>
    </div>
  );
  const comp = c.comparacao?.aberto === "proposto" ? c.comparacao : null;
  const pct = (n: number) => formatarPercentual(Math.round(n));
  const resumoFatias = (lista: FatiaDiagnostico[]) =>
    lista.slice(0, 3).map((f) => `${f.nome} ${pct(f.percentual)}`).join(" · ") + (lista.length > 3 ? ` · +${lista.length - 3}` : "");
  const economia = c.comparacao?.economiaMensal ?? 0;
  const sinalPct = comp?.percentual != null && comp.economiaMensal !== 0 ? ` (${economia > 0 ? "↓" : "↑"} ${formatarPercentual(Math.abs(Math.round(comp.percentual)))})` : comp?.percentual === null ? ` (${t("comparativo.semBase")})` : "";
  const preenchidas = `${completude} ${t("consolidado.preenchidas")}`;
  const resumoAcessivel = `${t("consolidado.titulo")}: ${
    semDados ? `${t("consolidado.semDadosMin")}, ${preenchidas}` : `${formatarBRL(c.totalMensal, "mês")}${parcial ? ` (${t("consolidado.parcial")}, ${preenchidas})` : ""}`
  }${comp && economia !== 0 ? ` · ${economia > 0 ? t("consolidado.economiaMin") : t("consolidado.aumentoMin")} ${formatarBRL(Math.abs(economia), "mês")}${sinalPct}` : ""}`;
  // Aberto: a parte que rola. Na tela larga fica dentro do card; no celular, dentro da folha.
  const corpo = (
    <>
      {c.estadoDados !== "completo" && (
        <div
          data-testid="consolidado-completude"
          className="flex items-center justify-between gap-2 border-t px-2 py-1 text-micro max-sm:flex-wrap max-sm:gap-0"
        >
          <span className="tabular-nums text-amber-700" title={c.preenchidas === c.atividades ? t("consolidado.subSemDados") : t("consolidado.preenchidasDica")}>
            {completude} {t("consolidado.preenchidas")}
          </span>
          {onPreencherEmLote && (
            <button
              type="button"
              data-testid="consolidado-preencher-lote"
              onClick={onPreencherEmLote}
              title={t("consolidado.abrirTabela")}
              className="shrink-0 rounded-md px-1 text-blue-700 underline-offset-2 hover:underline max-sm:min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {t("consolidado.preencherLote")}
            </button>
          )}
        </div>
      )}
      {aberto && c.comparacao && !semDados && (
        <div className="border-t px-2 py-1 text-xs text-gray-700">
          {comp ? (
            <DecomposicaoEconomia pessoas={comp.economiaPessoasMensal} total={economia} alinhada />
          ) : (
            <button className="font-medium text-blue-700 hover:underline" onClick={() => selecionar({ cenario: "proposto", etapaSelecionadaId: null })}>
              {t("comum.proposto")} {economia === 0 ? t("consolidado.mesmoCusto") : `${economia > 0 ? t("consolidado.economiza") : t("consolidado.custaMais")} ${formatarBRLCanvas(Math.abs(economia), "mês")}`} →
            </button>
          )}
        </div>
      )}
      {aberto && (
        <div className="space-y-1.5 border-t px-2 pb-2 pt-1.5">
          <dl className="space-y-0.5">
            <div className="flex justify-between gap-3" data-testid="consolidado-ciclo" title={t("consolidado.cicloDica")}>
              <dt className="text-gray-500">{t("consolidado.tempoCiclo")}</dt>
              <dd className="tabular-nums text-gray-800">{formatarDuracao(c.cicloMinutos)}</dd>
            </div>
            {comp && economia !== 0 && (
              <div className="flex justify-between gap-3" data-testid="consolidado-anual" title={t("consolidado.anualDica")}>
                <dt className="whitespace-nowrap text-gray-500">{economia > 0 ? t("comparativo.economia") : t("comparativo.aumento")}/{t("consolidado.ano")}</dt>
                <dd className={`whitespace-nowrap tabular-nums font-medium ${economia > 0 ? "text-economia" : "text-red-700"}`}>{variacaoDeCusto(economia).seta} {formatarBRLCanvas(Math.abs(economia) * 12, "ano")}</dd>
              </div>
            )}
            {linha(t("composicao.gente"), c.parcelas.gente, "consolidado-gente")}
            {linha(t("composicao.equipamentos"), c.parcelas.recursos, "consolidado-recursos")}
            {linha(t("card.sistemas"), c.parcelas.sistemas, "consolidado-sistemas")}
          </dl>
          <div className="flex flex-wrap justify-between gap-x-2 text-micro text-gray-500">
            <span>{plural(c.atividades, t("comum.atividade"), t("comum.atividades"))}</span>

          </div>
          {c.decisoes > 0 && (
            <p
              data-testid="consolidado-aviso-decisoes"
              title={`${plural(c.decisoes, t("consolidado.decisao"), t("consolidado.decisoes"))} ${t("consolidado.decisoesDica")}`}
              className="text-micro leading-snug text-gray-500"
            >
              ⓘ {t("consolidado.avisoRamos")}
            </p>
          )}
          {diag && (
            <details data-testid="consolidado-diagnostico" className="border-t pt-1.5 text-micro">
              <summary className="cursor-pointer select-none text-gray-600 hover:text-gray-900">{t("consolidado.diagnostico")}</summary>
              {/* UX-23: três achados com valor e atalho para o elemento; o restante fica em "Mais detalhes". */}
              <ul data-testid="diag-achados" className="mt-1 space-y-1">
                {diag.maisCara && (
                  <li data-testid="diag-mais-cara" className="flex items-baseline justify-between gap-2" title={t("consolidado.maisCaraDica")}>
                    <span className="min-w-0">
                      <span className="text-gray-500">{t("consolidado.maisCara")}: </span>
                      {onIrPara ? <button type="button" onClick={() => onIrPara(diag.maisCara!.id)} className="text-left text-blue-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">{diag.maisCara.nome}</button> : <span className="text-gray-800">{diag.maisCara.nome}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums text-gray-800">{formatarBRL(diag.maisCara.mensal, "mês")}</span>
                  </li>
                )}
                {diag.maisDemorada && (
                  <li data-testid="diag-mais-demorada" className="flex items-baseline justify-between gap-2" title={t("consolidado.maisDemoradaDica")}>
                    <span className="min-w-0">
                      <span className="text-gray-500">{t("consolidado.maisDemorada")}: </span>
                      {onIrPara ? <button type="button" onClick={() => onIrPara(diag.maisDemorada!.id)} className="text-left text-blue-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">{diag.maisDemorada.nome}</button> : <span className="text-gray-800">{diag.maisDemorada.nome}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums text-gray-800">{formatarDuracao(diag.maisDemorada.tempoMinutos)}</span>
                  </li>
                )}
                <li data-testid="diag-fase" className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0">
                    <span className="text-gray-500">{t("consolidado.faseDemorada")}: </span>
                    {diag.faseMaisDemorada
                      ? onIrPara ? <button type="button" onClick={() => onIrPara(diag.faseMaisDemorada!.faseId)} className="text-left text-blue-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">{diag.faseMaisDemorada.nome}</button> : <span className="text-gray-800">{diag.faseMaisDemorada.nome}</span>
                      : <span className="text-gray-500">{t("consolidado.faltaFase")}</span>}
                  </span>
                  {diag.faseMaisDemorada && <span className="shrink-0 tabular-nums text-gray-800">{formatarDuracao(diag.faseMaisDemorada.cicloMinutos)}</span>}
                </li>
              </ul>
              <details data-testid="diag-detalhes" className="mt-1.5 text-gray-500">
                <summary className="cursor-pointer select-none hover:text-gray-900">{t("consolidado.maisDetalhes")}</summary>
                <dl className="mt-1 space-y-0.5">
                  <div><dt className="inline text-gray-500">{t("consolidado.tempoTotal")}: </dt><dd className="inline text-gray-800">{diag.leadTimeMinutos === null ? t("consolidado.faltaTempo") : formatarDuracao(diag.leadTimeMinutos)}</dd></div>
                  <div><dt className="inline text-gray-500">{t("consolidado.passagens")}: </dt><dd className="inline text-gray-800">{diag.handoffs}{diag.ligacoesSemCargo > 0 && ` · ${diag.ligacoesSemCargo} ${t("consolidado.ligacoesSemCargo")}`}</dd><dt className="ml-2 inline text-gray-500">{t("consolidado.decisoesRotulo")}: </dt><dd className="inline text-gray-800">{diag.decisoes}</dd></div>
                  {diag.porCargo.length > 0 && (
                    <div data-testid="diag-por-cargo" title={`${t("consolidado.porCargoDica")}\n${diag.porCargo.map((f) => `${f.nome}: ${formatarBRL(f.mensal, "mês")} (${pct(f.percentual)})`).join("\n")}`}>
                      <dt className="inline text-gray-500">{t("consolidado.porCargo")}: </dt>
                      <dd className="inline tabular-nums text-gray-800">{resumoFatias(diag.porCargo)}</dd>
                    </div>
                  )}
                  {diag.porSistema.length > 0 && (
                    <div data-testid="diag-por-sistema" title={`${t("consolidado.porSistemaDica")}\n${diag.porSistema.map((f) => `${f.nome}: ${formatarBRL(f.mensal, "mês")} (${pct(f.percentual)})`).join("\n")}`}>
                      <dt className="inline text-gray-500">{t("consolidado.porSistema")}: </dt>
                      <dd className="inline tabular-nums text-gray-800">{resumoFatias(diag.porSistema)}</dd>
                    </div>
                  )}
                </dl>
              </details>
              {diag.pendencias.length > 0 && <p className="mt-1 text-gray-500">{t("consolidado.falta")}: {diag.pendencias.join(" · ")}</p>}
            </details>
          )}
          {(editarFrequencia || onCustoHoraCargo || onPremissas) && (
            <details data-testid="consolidado-premissas" className="border-t pt-1.5 text-micro">
              <summary className="cursor-pointer select-none text-gray-600 hover:text-gray-900 max-sm:py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
                {t("consolidado.premissas")}
              </summary>
              <div className="pointer-events-auto mt-1 max-h-[45vh] space-y-2 overflow-y-auto pr-0.5">
                {onCustoHoraCargo && prem.cargos.length > 0 && (
                  <div data-testid="premissas-cargos">
                    <p className="text-gray-500">{t("consolidado.custoHoraCargos")}</p>
                    <p className="text-amber-700" data-testid="premissas-aviso-gente">
                      {t("consolidado.mudaGente")}
                    </p>
                    <ul className="mt-1 space-y-1">
                      {prem.cargos.map(({ cargo, atividades, fluxos }) => (
                        <li key={cargo.id} className="flex items-center justify-between gap-1.5" data-testid="premissa-cargo">
                          <span className="min-w-0 text-gray-800" title={`${cargo.nome}: ${plural(atividades, t("comum.atividade"), t("comum.atividades"))} ${t("consolidado.aqui")}${fluxos > 1 ? ` · ${t("cadastro.usadoEm")} ${fluxos} ${t("compartilhado.fluxos")}` : ""}`}>
                            <span className="block min-w-0 break-words [hyphens:none]">{cargo.nome}</span>
                            {fluxos > 1 && <span className="block text-micro text-gray-500">{t("consolidado.em")} {fluxos} {t("compartilhado.fluxos")}</span>}
                          </span>
                          <span className="flex shrink-0 items-center gap-0.5 text-gray-500">
                            R$
                            <span className="w-16">
                              <CampoNumero
                                maximo={MAXIMO.custoHora}
                                valor={cargo.custoHora}
                                onChange={(n) => onCustoHoraCargo(cargo.id, n ?? 0)}
                                ariaLabel={`${t("consolidado.custoHoraDe")} ${cargo.nome} (R$)`}
                                className="px-1 py-0.5 text-right text-micro tabular-nums text-gray-900 max-sm:min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                              />
                            </span>
                            /h
                          </span>
                        </li>
                      ))}
                    </ul>
                    {prem.comCustoProprio > 0 && (
                      <p className="mt-1 text-gray-500">
                        {plural(prem.comCustoProprio, t("consolidado.atividadeTem"), t("consolidado.atividadesTem"))} {t("consolidado.custoProprio")}
                      </p>
                    )}
                  </div>
                )}
                {prem.frequencia.atividades > 0 && (
                  <p data-testid="premissas-frequencia" className="text-gray-600">
                    <span className="text-gray-500">{t("consolidado.frequencia")}: </span>
                    {prem.frequencia.min === null
                      ? t("consolidado.semNenhumaFrequencia")
                      : prem.frequencia.min === prem.frequencia.max
                        ? `${formatarNumero(prem.frequencia.min)}×${t("unidade.porMes")}`
                        : `${t("consolidado.faixaDe")} ${formatarNumero(prem.frequencia.min)} ${t("consolidado.faixaA")} ${formatarNumero(prem.frequencia.max!)}×${t("unidade.porMes")}`}
                    {prem.frequencia.semFrequencia > 0 && prem.frequencia.min !== null && (
                      <span className="text-amber-700"> · {plural(prem.frequencia.semFrequencia, t("consolidado.semFrequencia"), t("consolidado.semFrequencia"))}</span>
                    )}
                    <span className="block text-gray-500">{t("consolidado.tambemEditavel")}</span>
                  </p>
                )}
                {editarFrequencia && frequencias.length > 0 && (
                  <details data-testid="premissas-frequencias-lista">
                    <summary className="cursor-pointer text-gray-600">{t("consolidado.vezesPorAtividade")}</summary>
                    <ul className="mt-1 space-y-1">
                      {frequencias.map(({ id, nome, frequenciaMensal }) => (
                        <li key={id} className="flex items-center justify-between gap-1.5">
                          <span className="min-w-0 break-words [hyphens:none]">{nome}</span>
                          <span className="w-16 shrink-0">
                            <CampoNumero
                              maximo={MAXIMO.vezesPorMes}
                                valor={frequenciaMensal}
                              permiteVazio
                              ariaLabel={`${t("tabela.vezesDe")} ${nome}`}
                              data-testid="premissa-freq-atividade"
                              className="px-1 py-0.5 text-right text-micro tabular-nums text-gray-900 max-sm:min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                              onChange={(n) => atualizarAtividadesEmLote([id], { frequenciaMensal: n ?? 0 })}
                            />
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-2 space-y-1">
                      <CampoNumero
                        maximo={MAXIMO.vezesPorMes}
                                valor={frequenciaLote}
                        permiteVazio
                        ariaLabel={t("consolidado.vezesSemFrequencia")}
                        className="px-1 py-0.5 text-right text-micro tabular-nums text-gray-900 max-sm:min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        onChange={setFrequenciaLote}
                      />
                      <button
                        type="button"
                        data-testid="premissas-freq-aplicar-vazias"
                        disabled={!(frequenciaLote && frequenciaLote > 0) || semFrequencia.length === 0}
                        onClick={() => {
                          if (frequenciaLote && frequenciaLote > 0 && semFrequencia.length > 0)
                            atualizarAtividadesEmLote(semFrequencia, { frequenciaMensal: frequenciaLote });
                        }}
                        className="rounded-md border px-1.5 py-1 text-blue-700 disabled:opacity-50"
                      >
                        {t("consolidado.aplicarSemFrequencia")}
                      </button>
                    </div>
                  </details>
                )}
                {onPremissas && (
                  <label className="block">
                    <span className="text-gray-500">{t("consolidado.observacoes")}</span>
                    <textarea maxLength={10_000}
                      data-testid="premissas-texto"
                      value={premissas ?? ""}
                      onChange={(e) => onPremissas(e.target.value)}
                      rows={3}
                      placeholder={t("consolidado.observacoesExemplo")}
                      className="mt-0.5 w-full resize-y rounded-md border px-1.5 py-1 text-micro text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    />
                  </label>
                )}
              </div>
            </details>
          )}
          {!outro && onCriarProposto && (
            <button
              type="button"
              data-testid="consolidado-criar-proposto"
              onClick={onCriarProposto}
              title={t("consolidado.criarPropostoDica")}
              className="w-full rounded-md border border-dashed border-blue-200 px-1.5 py-1 text-left text-micro text-blue-700 hover:bg-blue-50 max-sm:min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              + {t("consolidado.criarProposto")}
            </button>
          )}
          <div className="border-t pt-1.5">{resumoTipos}</div>
        </div>
      )}
    </>
  );
  if (celular) {
    const comparando = comp !== null && economia !== 0 && !semDados;
    const cor = comparando ? (economia > 0 ? "text-economia-escuro" : "text-red-800") : semDados ? "text-gray-600" : "text-gray-900";
    return (
      <section aria-label={t("consolidado.titulo")} data-testid="consolidado-fluxo" data-aberto={aberto ? "sim" : "nao"} data-situacao={c.estadoDados}>
        <button
          ref={pilula}
          type="button"
          data-testid="consolidado-pilula"
          onClick={() => setAberto((v) => !v)}
          aria-expanded={aberto}
          aria-label={resumoAcessivel}
          className={`flex h-11 items-center gap-1 whitespace-nowrap rounded-full border bg-white px-3 text-sm font-semibold tabular-nums shadow-sm ${foco} ${cor}`}
        >
          {comparando ? (
            <span data-testid="consolidado-heroi">
              {variacaoDeCusto(economia).seta} {formatarBRLCanvas(Math.abs(economia), "mês")}
              {comp.percentual != null && ` · ${formatarPercentual(Math.abs(Math.round(comp.percentual)))}`}
            </span>
          ) : (
            <span data-testid="consolidado-total" data-estado={c.estadoDados}>{semDados ? t("custo.semDados") : formatarBRLCanvas(c.totalMensal, "mês")}</span>
          )}
          {parcial && <span className="text-xs font-medium text-amber-800">{t("consolidado.parcial")}</span>}
          <ChevronUp size={14} aria-hidden="true" className="shrink-0 text-gray-500" />
        </button>
        {aberto && (
          <FolhaCelular titulo={t("consolidado.custoProcesso")} testId="consolidado-folha" fechar={fecharFolha}>
            <div className="px-2 pb-2">
              <p className="text-2xl font-semibold tabular-nums text-gray-900" data-testid="consolidado-folha-total">
                {semDados ? t("custo.semDados") : formatarBRL(c.totalMensal, "mês")}
              </p>
              <p className="text-sm text-gray-600">
                {comp ? t("consolidado.cenarioProposto") : t("consolidado.cenarioAtual")}
                {estimativa && ` · ${t("consolidado.estimativa")}`}
                {!(semDados && c.horasMes === 0) && ` · ${formatarHoras(c.horasMes)}${t("unidade.porMes")}`}
              </p>
              {comparando && (
                <p className={`mt-2 rounded-md px-2 py-1.5 text-sm font-semibold tabular-nums ${economia > 0 ? "bg-economia-fundo text-economia-escuro" : "bg-red-50 text-red-800"}`}>
                  {economia > 0 ? t("comparativo.economia") : t("comparativo.aumento")} {t("consolidado.de")} {formatarBRL(Math.abs(economia), "mês")} {t("consolidado.vsAtualCurto")}<span className="whitespace-nowrap">{sinalPct}</span>
                </p>
              )}
            </div>
            {corpo}
          </FolhaCelular>
        )}
      </section>
    );
  }
  return (
    <section
      aria-label={t("consolidado.titulo")}
      data-testid="consolidado-fluxo"
      data-aberto={aberto ? "sim" : "nao"}
      // Tela baixa: o card rola por dentro em vez de cobrir o desenho inteiro.
      className={`nowheel pointer-events-auto border bg-white text-xs shadow-sm [interpolate-size:allow-keywords] motion-safe:transition-[height,max-height,border-radius] motion-safe:duration-200 ${aberto ? "max-h-[calc(100dvh-17rem)] h-auto w-60 overflow-y-auto rounded-lg" : "h-11 max-h-11 overflow-hidden rounded-full"}`}
    >
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        data-testid={aberto ? undefined : "consolidado-pilula"}
        aria-label={resumoAcessivel}
        title={aberto ? t("consolidado.recolher") : t("consolidado.verDetalhes")}
        className="flex min-h-10 w-full items-center justify-between gap-2 px-2 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <span className="min-w-0">
          {aberto && estimativa && <span className="block text-micro text-gray-500">{t("consolidado.estimativa")}</span>}
          {comp && aberto && (
            <span
              data-testid="consolidado-comparacao"
              data-sinal={economia > 0 ? "economia" : economia < 0 ? "aumento" : "igual"}
              title={`${t("consolidado.comparacaoDica")}${comp.percentual != null ? ` ${t("consolidado.percentualDoAtual")}` : ""}`}
              className={`mb-1 block rounded-md px-1.5 py-1 tabular-nums max-sm:py-0.5 ${
                economia > 0 ? "bg-economia-fundo text-economia-escuro" : economia < 0 ? "bg-red-50 text-red-800" : "bg-gray-50 text-gray-600"
              }`}
            >
              {economia === 0 ? (
                <span className="text-micro">{t("consolidado.igualAtual")}{comp.percentual === null ? ` (${t("comparativo.semBase")})` : " (0%)"}</span>
              ) : (
                <>
                  <span className="block text-micro uppercase tracking-wide opacity-80 max-sm:sr-only">
                    {economia > 0 ? t("comparativo.economia") : t("comparativo.aumento")} {comp.aberto === "atual" ? t("consolidado.doProposto") : t("consolidado.vsAtual")}
                  </span>
                  <span data-testid="consolidado-heroi" className="text-base font-bold whitespace-nowrap sm:text-xl" title={formatarBRL(Math.abs(economia), "mês")}>
                    {variacaoDeCusto(economia).seta}{" "}
                    {formatarBRLCanvas(Math.abs(economia), "mês")}
                  </span>
                  <span className="text-micro">{sinalPct}</span>
                </>
              )}
            </span>
          )}
          <span className={aberto ? "block text-micro uppercase tracking-wide text-gray-500" : "sr-only"}>
            {comp ? (comp.aberto === "atual" ? t("consolidado.cenarioAtual") : t("consolidado.cenarioProposto")) : t("consolidado.custoTotal")}
            <span className="max-sm:sr-only"> {t("consolidado.doProcesso")}</span>
          </span>
          {semDados ? (
            <span
              className="font-semibold text-gray-500"
              data-testid="consolidado-total"
              data-estado="sem-dados"
              title={t("consolidado.nenhumaPreenchida")}
            >
              {t("custo.semDados")}
            </span>
          ) : (
            <span
              className={`font-semibold tabular-nums text-gray-900 ${comp ? "" : "text-base"}`}
              data-testid="consolidado-total"
              data-estado={c.estadoDados}
              title={`${formatarBRL(c.totalMensal, "mês")}${parcial ? ` — ${t("consolidado.parcialDetalhe")}` : ""}`}
            >
              {formatarBRLCanvas(c.totalMensal, "mês")}
            </span>
          )}
          {parcial && (
            <span
              data-testid="consolidado-parcial"
              title={t("consolidado.parcialDica")}
              className="ml-1 whitespace-nowrap rounded-md bg-amber-50 px-1 text-micro tabular-nums text-amber-800"
            >
              {t("consolidado.parcial")} · {completude}
            </span>
          )}
          {!aberto && comp && !semDados && economia !== 0 && (
            <span data-testid="consolidado-comparacao" className={economia > 0 ? "text-economia-escuro" : "text-red-800"}>
              <span className="sr-only">{economia > 0 ? t("comparativo.economia") : t("comparativo.aumento")} {t("consolidado.vsAtual")}</span>
              <span data-testid="consolidado-heroi" className="ml-2 whitespace-nowrap text-base font-semibold">{variacaoDeCusto(economia).seta} {formatarBRLCanvas(Math.abs(economia), "mês")}</span>
            </span>
          )}
          {aberto && !(semDados && c.horasMes === 0) && (
            <span className={`tabular-nums text-gray-500 ${comp ? "max-sm:hidden" : ""}`}> · {formatarHoras(c.horasMes)}{t("unidade.porMes")}</span>
          )}
        </span>
        {aberto ? <ChevronUp size={14} className="shrink-0 text-gray-500" /> : <ChevronDown size={14} className="shrink-0 text-gray-500" />}
      </button>
      {aberto && corpo}
    </section>
  );
}

export default memo(ConsolidadoFluxo);
