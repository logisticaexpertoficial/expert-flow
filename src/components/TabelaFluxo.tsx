"use client";

import { useBlueprint } from "@/lib/store";
import { MAXIMO } from "@/lib/limitesNumericos";
import CampoNumero from "./CampoNumero";
import type { PatchAtividades } from "@/lib/tabela";
import { custoEtapa, resumoCenario } from "@/lib/custos";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowUp, ExternalLink, Workflow } from "lucide-react";
import { formatarHoras, plural } from "@/lib/formato";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { localizarSituacao } from "@/lib/i18n/calculo";
import type { Chave } from "@/lib/i18n";
import { useI18n } from "./IdiomaProvider";
import { INFO_MODO, ORDEM_MODOS } from "@/lib/modos";
import {
  FILTRO_VAZIO,
  filtrarLinhas,
  linhasTabela,
  ordenarLinhas,
  SEM_CARGO,
  subprocessosTabela,
  temGap,
  type ColunaTabela,
  type Direcao,
  type FiltroTabela,
} from "@/lib/tabela";
import type { Cliente, Fluxo, ModoExecucao, NomeCenario } from "@/lib/tipos";
import { INFO_TIPO_ATIVIDADE } from "@/lib/tipoAtividade";
import IconeModo from "./IconeModo";

const COLUNAS: { id: ColunaTabela; rotulo: Chave; num?: boolean; ajuda?: Chave }[] = [
  { id: "nome", rotulo: "tabela.atividade" },
  { id: "tipo", rotulo: "tabela.tipo", ajuda: "tabela.tipoAjuda" },
  { id: "modo", rotulo: "tabela.modo", ajuda: "tabela.modoAjuda" },
  { id: "cargo", rotulo: "tabela.responsavel" },
  { id: "sistema", rotulo: "tabela.sistema" },
  { id: "horas", rotulo: "tabela.horasMes", num: true },
  { id: "mensal", rotulo: "tabela.reaisMes", num: true },
  { id: "gap", rotulo: "tabela.diferenca", num: true },
];

const STATUS_GAP = { removida: "tabela.sai", nova: "tabela.nova", alterada: "tabela.alterada", igual: "tabela.igual" } as const;

/** Visão tabela do cenário aberto. Clicar numa linha seleciona a atividade (mantida ao voltar ao desenho). */
export default function TabelaFluxo({
  fluxo,
  aberto,
  cliente,
  selecionadaId,
  onSelecionar,
  onAbrirSubprocesso,
  voltar,
}: {
  fluxo: Fluxo;
  aberto: NomeCenario;
  cliente: Cliente;
  selecionadaId: string | null;
  onSelecionar: (id: string) => void;
  /** Abre o fluxo apontado pelo subprocesso (na mesma visão Tabela). */
  onAbrirSubprocesso?: (fluxoId: string) => void;
  /** Chegou aqui por um subprocesso da tabela: link de volta ao pai. */
  voltar?: { nome: string; onVoltar: () => void } | null;
}) {
  const { t, idioma } = useI18n();
  const aplicarLote = useBlueprint((s) => s.atualizarAtividadesEmLote);
  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set());
  useEffect(() => { setSelecionadas(new Set()); }, [fluxo.id, aberto]);
  const [patch, setPatch] = useState<PatchAtividades>({});
  const cenario = aberto === "proposto" && fluxo.proposto ? fluxo.proposto : fluxo.atual;
  const idsSelecionados = cenario.nodes.filter((n) => selecionadas.has(n.id) && (!n.type || n.type === "etapa")).map((n) => n.id);
  const alternar = (id: string) => setSelecionadas((antes) => { const proximo = new Set(antes); if (proximo.has(id)) proximo.delete(id); else proximo.add(id); return proximo; });
  const [filtro, setFiltro] = useState<FiltroTabela>(FILTRO_VAZIO);
  const [ordem, setOrdem] = useState<{ coluna: ColunaTabela; dir: Direcao }>({ coluna: "mensal", dir: "desc" });
  const resumo = resumoCenario(aberto === "proposto" && fluxo.proposto ? fluxo.proposto : fluxo.atual, cliente);
  const linhas = useMemo(() => {
    void idioma;
    return linhasTabela(fluxo, aberto, cliente).map((l) => ({ ...l, situacao: localizarSituacao(l.situacao) }));
  }, [fluxo, aberto, cliente, idioma]);
  const subs = useMemo(() => subprocessosTabela(fluxo, aberto, cliente), [fluxo, aberto, cliente]);
  const visiveis = ordenarLinhas(filtrarLinhas(linhas, filtro), ordem.coluna, ordem.dir);
  const ativo = JSON.stringify(filtro) !== JSON.stringify(FILTRO_VAZIO);
  // Filtros valem para atividades; com filtro ativo, subprocessos (rollups) saem da lista e da soma.
  const subsVisiveis = ativo ? [] : subs;
  const total =
    visiveis.reduce((s, l) => s + (l.situacao.estado === "completo" ? l.mensal : 0), 0) +
    subsVisiveis.reduce((s, p) => s + p.mensal, 0);
  const incompletas =
    visiveis.filter((l) => l.situacao.estado !== "completo").length + subsVisiveis.reduce((s, p) => s + p.incompletas, 0);
  const muda = (p: Partial<FiltroTabela>) => setFiltro((f) => ({ ...f, ...p }));
  const ordenar = (coluna: ColunaTabela) =>
    setOrdem((o) => ({ coluna, dir: o.coluna === coluna && o.dir === "desc" ? "asc" : "desc" }));
  const campo = "rounded-md border bg-white px-2 py-1 text-sm";

  return (
    <div className="flex h-full flex-col" data-testid="tabela-fluxo">
      <p data-testid="tabela-total-fluxo" className="border-b px-4 py-2 text-sm font-semibold tabular-nums">
        {t("tabela.totalFluxo")} · {aberto === "proposto" && fluxo.proposto ? t("comum.proposto") : t("comum.atual")}: {formatarBRL(resumo.totalMensal, "mês")}
        <span className="ml-2 text-xs font-normal text-gray-500">{t("tabela.totalNota")}</span>
      </p>
      <div role="search" aria-label={t("tabela.filtros")} className="flex flex-wrap items-center gap-2 border-b bg-gray-50 px-4 py-2 text-sm">
        {voltar && (
          <button onClick={voltar.onVoltar} data-testid="voltar-fluxo-pai" className="mr-1 inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-blue-700 hover:bg-blue-50">
            <ArrowLeft size={14} aria-hidden="true" /> {t("tabela.voltarA")} {voltar.nome}
          </button>
        )}
        <input autoComplete="off"
          type="search"
          aria-label={t("tabela.buscar")}
          placeholder={t("tabela.buscar")}
          value={filtro.texto}
          onChange={(e) => muda({ texto: e.target.value })}
          className={`${campo} w-72`}
        />
        <select aria-label={t("tabela.filtrarModo")} value={filtro.modo} onChange={(e) => muda({ modo: e.target.value as ModoExecucao | "" })} className={campo}>
          <option value="">{t("tabela.todosModos")}</option>
          {ORDEM_MODOS.map((m) => (
            <option key={m} value={m}>
              {INFO_MODO[m].rotulo}
            </option>
          ))}
        </select>
        <select aria-label={t("tabela.filtrarCargo")} value={filtro.cargoId} onChange={(e) => muda({ cargoId: e.target.value })} className={campo}>
          <option value="">{t("tabela.todosCargos")}</option>
          {cliente.cargos.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
          <option value={SEM_CARGO}>— {t("tabela.semCargo")} —</option>
        </select>
        <label className="flex items-center gap-1 text-gray-700">
          <input type="checkbox" className="h-4 w-4" checked={filtro.soGap} disabled={!fluxo.proposto} onChange={(e) => muda({ soGap: e.target.checked })} />
          {t("tabela.soDiferenca")}
        </label>
        <label className="flex items-center gap-1 text-gray-700">
          <input type="checkbox" className="h-4 w-4" checked={filtro.soIncompletas} onChange={(e) => muda({ soIncompletas: e.target.checked })} />
          {t("tabela.soIncompletas")}
        </label>
        {ativo && (
          <button onClick={() => setFiltro(FILTRO_VAZIO)} className="text-blue-600 hover:underline">
            {t("tabela.limpar")}
          </button>
        )}
        <span className="ml-auto text-xs text-gray-500" data-testid="contagem-tabela">
          {plural(visiveis.length, t("comum.atividade"), t("comum.atividades"))} {t("tabela.deTotal")} {linhas.length}
          {subs.length > 0 && (ativo ? ` · ${plural(subs.length, t("tabela.subOculto"), t("tabela.subOcultos"))} ${t("tabela.peloFiltro")}` : ` · ${plural(subs.length, t("tabela.subprocesso"), t("tabela.subprocessos"))}`)}
        </span>
      </div>
      {/* No celular o lote só ocupa a tela depois de selecionar alguma linha. */}
      <div className={`flex flex-wrap items-center gap-2 border-b bg-blue-50 px-4 py-2 text-sm ${idsSelecionados.length ? "" : "max-sm:hidden"}`}>
        <span>{t("tabela.aplicarSelecionadas")} ({idsSelecionados.length})</span>
        <select className={campo} aria-label={t("tabela.responsavelLote")} value={patch.cargoId === null ? SEM_CARGO : patch.cargoId ?? ""} onChange={(e) => setPatch({ ...patch, cargoId: e.target.value === SEM_CARGO ? null : e.target.value })}>
          <option value="">{t("tabela.responsavelManter")}</option>
          <option value={SEM_CARGO}>{t("tabela.semResponsavel")}</option>
          {cliente.cargos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
        <div className="w-36"><CampoNumero maximo={MAXIMO.tempoMinutos} permiteVazio valor={typeof patch.tempoMinutos === "number" ? patch.tempoMinutos : null} ariaLabel={t("tabela.tempoLote")} placeholder={t("tabela.tempoMin")} onChange={(n) => setPatch({ ...patch, tempoMinutos: n })} /></div>
        <div className="w-36"><CampoNumero maximo={MAXIMO.vezesPorMes} permiteVazio valor={typeof patch.frequenciaMensal === "number" ? patch.frequenciaMensal : null} ariaLabel={t("tabela.vezesLote")} placeholder={t("tabela.vezesMes")} onChange={(n) => setPatch({ ...patch, frequenciaMensal: n })} /></div>
        <button className="rounded-md border bg-white px-3 py-1 text-blue-700 disabled:opacity-40" disabled={!idsSelecionados.length} onClick={() => aplicarLote(idsSelecionados, patch)}>{t("tabela.aplicar")}</button>
        <span className="text-xs text-gray-600">{t("tabela.campoVazio")}</span>
      </div>
      <div className="flex-1 overflow-auto">
        <table className="w-full text-sm" aria-label={`${t("tabela.atividadesCenario")} ${aberto === "proposto" ? t("comum.proposto") : t("comum.atual")}`}>
          <thead className="sticky top-0 bg-white text-left text-xs text-gray-500 shadow-[0_1px_0_#e5e7eb]">
            <tr>
              <th scope="col" className="px-3 py-2"><input type="checkbox" aria-label={t("tabela.selecionarTodas")} checked={visiveis.length > 0 && visiveis.every((l) => selecionadas.has(l.id))} ref={(el) => { if (el) el.indeterminate = visiveis.some((l) => selecionadas.has(l.id)) && !visiveis.every((l) => selecionadas.has(l.id)); }} onChange={(e) => { const marcar = e.target.checked; setSelecionadas((antes) => { const proximo = new Set(antes); visiveis.forEach((l) => { if (marcar) proximo.add(l.id); else proximo.delete(l.id); }); return proximo; }); }} /></th>
              {COLUNAS.map((c) => (
                <th scope="col"
                  key={c.id}
                  aria-sort={ordem.coluna === c.id ? (ordem.dir === "asc" ? "ascending" : "descending") : "none"}
                  className={`px-3 py-2 font-medium ${c.num ? "text-right tabular-nums" : ""}`}
                >
                  <button
                    onClick={() => ordenar(c.id)}
                    title={`${c.ajuda ? `${t(c.ajuda)} ` : ""}${t("tabela.ordenarPor")} ${t(c.rotulo)}`}
                    className={`inline-flex items-center gap-1 hover:text-gray-900 ${ordem.coluna === c.id ? "text-gray-900" : ""}`}
                  >
                    {t(c.rotulo)}
                    {ordem.coluna === c.id &&
                      (ordem.dir === "asc" ? <ArrowUp size={12} aria-hidden="true" /> : <ArrowDown size={12} aria-hidden="true" />)}
                  </button>
                </th>
              ))}
              <th scope="col" className="px-3 py-2 font-medium">{t("tabela.tempoExecucao")}</th>
              <th scope="col" className="px-3 py-2 font-medium">{t("tabela.vezesMes")}</th>
            </tr>
          </thead>
          <tbody>
            {visiveis.map((l) => {
              const no = cenario.nodes.find((n) => n.id === l.id)!;
              const taxa = custoEtapa(no, cliente).custoHora;
              const ok = l.situacao.estado === "completo";
              const sel = l.id === selecionadaId;
              return (
                <tr
                  key={l.id}
                  data-id={l.id}
                  aria-selected={sel}
                  tabIndex={0}
                  onClick={() => onSelecionar(l.id)}
                  onKeyDown={(e) => e.target === e.currentTarget && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelecionar(l.id))}
                  className={`cursor-pointer border-b focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${sel ? "bg-blue-50" : "hover:bg-gray-50"}`}
                >
                  <td className="px-3 py-1.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`${t("tabela.selecionar")} ${l.nome}`} checked={selecionadas.has(l.id)} onChange={() => alternar(l.id)} /></td>
                  <td className="px-3 py-1.5 font-medium text-gray-800">{l.nome}</td>
                  <td className="px-3 py-1.5 text-gray-700">{INFO_TIPO_ATIVIDADE[l.tipo].rotulo}</td>
                  <td className="px-3 py-1.5">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <IconeModo modo={l.modo} tamanho={12} /> {INFO_MODO[l.modo].rotulo}
                    </span>
                  </td>
                  <td className="px-3 py-1.5 text-gray-700" onClick={(e) => e.stopPropagation()}>
                    <select className={campo} aria-label={`${t("tabela.responsavelDe")} ${l.nome}`} value={no.data.cargoId ?? ""} onChange={(e) => aplicarLote([l.id], { cargoId: e.target.value || null })}>
                      <option value="">{t("tabela.semResponsavel")}</option>
                      {cliente.cargos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                    </select>
                    <span className="block whitespace-nowrap text-xs text-gray-500">{formatarBRL(taxa, "h")} · {no.data.custoHoraManual != null ? t("tabela.proprio") : l.cargoNome ? t("tabela.doCargo") : t("tabela.semCargo")}</span>
                  </td>
                  <td className="px-3 py-1.5 text-gray-700">{l.sistemas || <span className="text-gray-500">—</span>}</td>
                  <td className="whitespace-nowrap px-3 py-1.5 text-right tabular-nums">{formatarHoras(l.horasMes)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums" data-situacao={l.situacao.estado}>
                    {ok ? (
                      formatarBRL(l.mensal)
                    ) : (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap text-amber-700">
                        <AlertTriangle size={11} aria-hidden="true" /> {l.situacao.texto}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums">
                    {l.gap === null || l.statusGap === null ? (
                      <span className="text-gray-500" title={t("tabela.semProposto")}>—</span>
                    ) : (
                      <span className={temGap(l) ? (l.gap > 0 ? "text-economia" : l.gap < 0 ? "text-red-700" : "text-amber-700") : "text-gray-500"}>
                        {temGap(l) ? `${l.gap > 0 ? "↓ " : l.gap < 0 ? "↑ " : ""}${formatarBRL(Math.abs(l.gap))}` : t("tabela.igual")}
                        {l.statusGap !== "igual" && l.statusGap !== "alterada" && (
                          <span className="ml-1 text-micro text-gray-500">({t(STATUS_GAP[l.statusGap])})</span>
                        )}
                      </span>
                    )}
                  </td>
                  <td className="w-36 px-3 py-1.5" onClick={(e) => e.stopPropagation()}><CampoNumero maximo={MAXIMO.tempoMinutos} ariaLabel={`${t("tabela.tempoDe")} ${l.nome} ${t("tabela.minPorExecucao")}`} permiteVazio valor={no.data.modo === "automatica" ? no.data.tempoMinutos : no.data.tempoMinutos || null} onChange={(n) => aplicarLote([l.id], { tempoMinutos: n ?? 0 })} /></td>
                  <td className="w-32 px-3 py-1.5" onClick={(e) => e.stopPropagation()}><CampoNumero maximo={MAXIMO.vezesPorMes} ariaLabel={`${t("tabela.vezesDe")} ${l.nome}`} permiteVazio valor={no.data.frequenciaMensal || null} onChange={(n) => aplicarLote([l.id], { frequenciaMensal: n ?? 0 })} /></td>
                </tr>
              );
            })}
            {subsVisiveis.length > 0 && (
              <tr className="bg-gray-50 text-xs text-gray-500">
                <td colSpan={COLUNAS.length + 3} className="px-3 py-1 font-medium">
                  {t("tabela.subTotal")}
                </td>
              </tr>
            )}
            {subsVisiveis.map((p) => {
              const sel = p.id === selecionadaId;
              return (
                <tr
                  key={`sub-${p.fluxoId}`}
                  data-id={p.id}
                  data-subprocesso={p.fluxoId}
                  aria-selected={sel}
                  tabIndex={0}
                  onClick={() => onSelecionar(p.id)}
                  onKeyDown={(e) => e.target === e.currentTarget && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelecionar(p.id))}
                  className={`cursor-pointer border-b focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${sel ? "bg-blue-50" : "hover:bg-gray-50"}`}
                >
                  <td />
                  <td className="px-3 py-1.5 font-medium text-gray-800">
                    <span className="inline-flex items-center gap-1.5">
                      <Workflow size={12} aria-hidden="true" className="text-gray-500" /> {p.nome}
                    </span>
                    {onAbrirSubprocesso && cliente.fluxos.some((f) => f.id === p.fluxoId) && (
                      <button
                        onClick={(e) => { e.stopPropagation(); onAbrirSubprocesso(p.fluxoId); }}
                        onKeyDown={(e) => e.stopPropagation()}
                        aria-label={`${t("tabela.abrirSub")} ${p.nome}`}
                        title={t("tabela.abrirSubDica")}
                        className="ml-2 inline-flex items-center gap-0.5 rounded-md px-1 text-xs font-normal text-blue-700 hover:bg-blue-50"
                      >
                        <ExternalLink size={11} aria-hidden="true" /> {t("tabela.abrir")}
                      </button>
                    )}
                  </td>
                  <td className="px-3 py-1.5 text-gray-600">{t("elemento.subprocesso")}</td>
                  <td className="px-3 py-1.5 text-gray-500">—</td>
                  <td className="px-3 py-1.5 text-gray-500" colSpan={2}>{t("tabela.varios")}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{formatarHoras(p.horasMes)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums" data-situacao={p.incompletas ? "incompleto" : "completo"}>
                    {formatarBRL(p.mensal)}
                    {p.incompletas > 0 && (
                      <span className="ml-1 inline-flex items-center gap-0.5 text-micro text-amber-700" title={t("tabela.subestimado")}>
                        <AlertTriangle size={11} aria-hidden="true" /> {p.incompletas}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums">
                    {p.gap === null ? (
                      <span className="text-gray-500">—</span>
                    ) : Math.abs(p.gap) < 0.005 ? (
                      <span className="text-gray-500">{t("tabela.igual")}</span>
                    ) : (
                      <span className={p.gap > 0 ? "text-economia" : "text-red-700"}>
                        {p.gap > 0 ? "↓ " : "↑ "}
                        {formatarBRL(Math.abs(p.gap))}
                      </span>
                    )}
                  </td>
                  <td colSpan={2} />
                </tr>
              );
            })}
            {visiveis.length === 0 && (
              <tr>
                <td colSpan={COLUNAS.length + 3} className="px-3 py-6 text-center text-gray-500">
                  {t("tabela.nenhuma")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-4 border-t bg-gray-50 px-4 py-2 text-xs text-gray-600">
        <span>
          {t("tabela.soma")} <strong className="tabular-nums text-gray-800">{formatarBRL(total, "mês")}</strong>
        </span>
        {incompletas > 0 && (
          <span className="flex items-center gap-1 text-amber-700">
            <AlertTriangle size={11} aria-hidden="true" /> {plural(incompletas, t("tabela.incompletaFora"), t("tabela.incompletasFora"))}
          </span>
        )}
        <span className="ml-auto">{t("tabela.rodape")}</span>
      </div>
    </div>
  );
}
