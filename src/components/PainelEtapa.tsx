"use client";

import { MAX_NOME } from "@/lib/limitesEntrada";
import { criarFluxoDoSubprocesso } from "@/lib/criarSubprocesso";
import { loteDemaisDaFase } from "@/lib/tabela";
import { useDialogo } from "./Dialogo";

import { erroReferencia } from "@/lib/subprocessos";
import { useFluxoAtual } from "@/lib/store";
import { usePreferencias } from "@/lib/preferencias";
import { atribuirRaias } from "@/lib/raias";
import { excluirReligando } from "@/lib/religar";
import { ehNomePadrao, tamanhoNo, tipoDoNo } from "@/lib/elementos";
import { fasesOrdenadas, posicaoLivre, tamanhoNovo, TOPO_FASE, FOLGA_CARD } from "@/lib/posicaoNova";
import { useEffect, useRef, useState, type FocusEvent, type MouseEvent } from "react";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { custoEtapa, situacaoCusto } from "@/lib/custos";
import { formatarDuracao, formatarHoras, plural } from "@/lib/formato";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { localizarSituacao } from "@/lib/i18n/calculo";
import { t as traduzirAtivo } from "@/lib/i18n";
import { useI18n } from "./IdiomaProvider";
import { resumirRaia } from "@/lib/resumoRaia";
import { useBlueprint } from "@/lib/store";
import type { Cenario, Cliente, EtapaData, EtapaNode, ModoExecucao, TipoNo } from "@/lib/tipos";
import { INFO_MODO, ORDEM_MODOS } from "@/lib/modos";
import { ehTipoAtividade, INFO_TIPO_ATIVIDADE, ORDEM_TIPOS_ATIVIDADE, tipoAtividadeEfetivo } from "@/lib/tipoAtividade";
import { MAXIMO } from "@/lib/limitesNumericos";
import CampoNumero from "./CampoNumero";
import IconeTipoAtividade from "./IconeTipoAtividade";
import TaxaDaAtividade from "./TaxaDaAtividade";
import VinculosAtividade from "./VinculosAtividade";
import Dica from "./Dica";
import { avisarExclusao } from "./AvisoDesfazer";
import { composicaoAtividade } from "@/lib/composicao";
import { formulaPremissa } from "@/lib/bloco5-painel";

/** Nome padrão ("Atividade 7") vem todo selecionado ao entrar no campo: digitar substitui em vez de grudar no fim. */
const selecionarNomePadrao = {
  onFocus: (e: FocusEvent<HTMLInputElement>) => {
    if (!ehNomePadrao(e.currentTarget.value)) return;
    e.currentTarget.select();
    e.currentTarget.dataset.nomePadrao = "selecionado";
  },
  // O clique que deu o foco soltaria o cursor no meio do texto e desfaria a seleção.
  onMouseUp: (e: MouseEvent<HTMLInputElement>) => {
    if (e.currentTarget.dataset.nomePadrao !== "selecionado") return;
    e.preventDefault();
    delete e.currentTarget.dataset.nomePadrao;
  },
};

/** Como cada elemento é chamado na confirmação e no aviso de exclusão. */
const feminino = (nome: () => string) => ({ feminino: true, get artigo() { return traduzirAtivo("painel.artigoA"); }, get nome() { return nome(); } });
const masculino = (nome: () => string) => ({ feminino: false, get artigo() { return traduzirAtivo("painel.artigoO"); }, get nome() { return nome(); } });
const NOME_EXCLUSAO: Record<TipoNo, { feminino: boolean; artigo: string; nome: string }> = {
  etapa: feminino(() => traduzirAtivo("comum.atividade")),
  subprocesso: masculino(() => traduzirAtivo("painel.nome.subprocesso")),
  decisao: feminino(() => traduzirAtivo("painel.nome.decisao")),
  inicio: masculino(() => traduzirAtivo("painel.nome.inicio")),
  fim: masculino(() => traduzirAtivo("painel.nome.fim")),
  raia: feminino(() => traduzirAtivo("painel.nome.fase")),
};

export default function PainelEtapa({
  etapa,
  cliente,
}: {
  etapa: EtapaNode;
  cliente: Cliente;
}) {
  const { t } = useI18n();
  const ROTULO_CUSTO_CARD = t("custo.card.rotulo");
  const REGRA_CUSTO_CARD = t("custo.card.regra");
  const REGRA_PESSOAS = t("regra.pessoas");
  const { confirmar } = useDialogo();
  const fluxo = useFluxoAtual();
  const atualizarCenario = useBlueprint((s) => s.atualizarCenarioAberto);
  const selecionar = useBlueprint((s) => s.selecionar);
  const definirTipoAtividade = useBlueprint((s) => s.definirTipoAtividade);
  const cenarioAberto = useBlueprint((s) => s.cenario);
  const definirLayout = usePreferencias((s) => s.definir);
  const editar = usePreferencias((s) => s.editar);
  /** Volta ao painel do fluxo (que fica aberto, mesmo se estava recolhido). */
  const voltar = () => {
    definirLayout({ painel: true });
    selecionar({ etapaSelecionadaId: null });
  };
  const aplicarLote = useBlueprint((s) => s.atualizarAtividadesEmLote);
  const [confirmandoFase, setConfirmandoFase] = useState(false);
  useEffect(() => { setConfirmandoFase(false); }, [etapa.id, cenarioAberto]);
  const cenarioDaFase = fluxo ? (cenarioAberto === "proposto" && fluxo.proposto ? fluxo.proposto : fluxo.atual) : null;
  const loteFase = cenarioDaFase ? loteDemaisDaFase(cenarioDaFase, etapa.id) : { ids: [], patch: {} };
  const fases = cenarioDaFase ? fasesOrdenadas(cenarioDaFase) : [];
  const moverParaFase = (faseId: string) => atualizarCenario((c) => {
    const fase = c.nodes.find((n) => n.id === faseId && n.type === "raia");
    if (!fase) return c;
    const altura = Math.max(tamanhoNo(fase).altura, TOPO_FASE + tamanhoNovo("etapa").altura + FOLGA_CARD);
    const moldura = { ...fase, style: { ...(fase.style as object), height: altura } };
    const base = c.nodes.filter((n) => n.id !== etapa.id).map((n) => n.id === faseId ? moldura : n);
    const r = posicaoLivre({ ...c, nodes: base }, "etapa", { selecionadoId: faseId });
    if (r.faseId !== faseId) return c;
    const movida = atribuirRaias({
      ...c,
      nodes: c.nodes.map((n) => {
        if (n.id === etapa.id) return { ...n, position: r.posicao };
        if (n.id === faseId) return r.novaLarguraFase ? { ...moldura, style: { ...moldura.style, width: r.novaLarguraFase } } : moldura;
        return n;
      }),
    });
    return movida.nodes.some((n) => n.id === etapa.id && n.raiaId === faseId) ? movida : c;
  });
  const d = etapa.data;
  const custo = custoEtapa(etapa, cliente);

  const alterar = (parcial: Partial<EtapaData>) =>
    atualizarCenario((c) =>
      atribuirRaias({
        ...c,
        nodes: c.nodes.map((n) => {
          if (n.id !== etapa.id) return n;
          return { ...n, data: { ...n.data, ...parcial } };
        }),
      }),
    );

  const excluir = async () => {
    const { nome, artigo, feminino: ehFeminino } = NOME_EXCLUSAO[tipoDoNo(etapa)];
    if (!(await confirmar(`${t("comum.excluir")} ${artigo} ${nome} "${d.label}"?`))) return;
    let religadas = 0;
    atualizarCenario((c) => {
      const r = excluirReligando(c, [etapa.id]);
      religadas = r.religadas;
      return atribuirRaias(r.cenario);
    });
    selecionar({ etapaSelecionadaId: null });
    avisarExclusao(`${nome[0].toUpperCase()}${nome.slice(1)} "${d.label}" ${ehFeminino ? t("painel.excluida") : t("painel.excluido")}` +
      (religadas ? t("painel.religado") : "."));
  };

  // Painel dos elementos sem custo próprio (raia, subprocesso, início, fim, decisão): layout enxuto —
  // nome como título editável, o resumo (raia) logo abaixo e a configuração em uma linha.
  if (etapa.type && etapa.type !== "etapa")
    return (
      <div className="p-6 space-y-4 text-sm">
        <button onClick={voltar} className="text-xs text-blue-600 hover:underline">
          ← {t("comum.painelFluxo")}
        </button>
        <div>
          <span className="block text-micro uppercase tracking-wide text-gray-500">
            {etapa.type === "raia" ? (
              <>
                {t("elemento.raia")}{" "}
                <span
                  className="cursor-help normal-case tracking-normal text-gray-500"
                  title={t("painel.raiaSwimlane")}
                  aria-label={t("painel.tambemRaia")}
                  data-testid="dica-fase-raia"
                >
                  ⓘ
                </span>
              </>
            ) : etapa.type === "subprocesso" ? t("elemento.subprocesso") : t("painel.elemento")}
          </span>
          <input autoComplete="off" maxLength={MAX_NOME}
            aria-label={t("painel.nomeElemento")}
            {...selecionarNomePadrao}
            className="-mx-1 w-full rounded-md px-1 py-0.5 text-base font-semibold break-words [hyphens:none] text-gray-900 hover:bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={d.label}
            onChange={(e) => alterar({ label: e.target.value })}
          />
        </div>
        {etapa.type === "subprocesso" && (
          <div className="space-y-2 text-xs">
            <label className="block">
              <span className="text-gray-500">{t("painel.fluxoMesmoCliente")}</span>
              <select
                aria-label={t("painel.fluxoSubprocesso")}
                className="mt-0.5 w-full rounded-md border px-1.5 py-1"
                value={d.fluxoRefId ?? ""}
                onChange={(e) => {
                  if (
                    !e.target.value ||
                    !erroReferencia(cliente, fluxo?.id ?? "", e.target.value)
                  )
                    alterar({ fluxoRefId: e.target.value || null });
                }}
              >
                <option value="">{t("painel.escolherFluxo")}</option>
                {cliente.fluxos.map((f) => (
                  <option
                    key={f.id}
                    value={f.id}
                    disabled={!!erroReferencia(cliente, fluxo?.id ?? "", f.id)}
                  >
                    {f.nome}
                  </option>
                ))}
              </select>
            </label>
            {d.fluxoRefId &&
            erroReferencia(cliente, fluxo?.id ?? "", d.fluxoRefId) ? (
              <p role="alert" className="text-red-700">
                {erroReferencia(cliente, fluxo?.id ?? "", d.fluxoRefId)}
              </p>
            ) : (
              d.fluxoRefId && (
                <button
                  className="block text-blue-600 hover:underline"
                  onClick={() =>
                    useBlueprint.getState().abrirSubprocesso(d.fluxoRefId!)
                  }
                >
                  {t("sub.abrirAria")}
                </button>
              )
            )}
            {!d.fluxoRefId && <button className="text-blue-700 underline" onClick={() => { if (fluxo) useBlueprint.getState().atualizarCliente(cliente.id, (c) => criarFluxoDoSubprocesso(c, fluxo.id, cenarioAberto, etapa.id)); }}>{t("painel.criarFluxoSub")}</button>}
            <p className="text-gray-500">
              {t("painel.explicaSub")}
            </p>
          </div>
        )}
        {etapa.type === "raia" && (
          <>
            {fluxo && <ResumoDaRaia raiaId={etapa.id} cenario={cenarioAberto === "proposto" && fluxo.proposto ? fluxo.proposto : fluxo.atual} nome={cenarioAberto} cliente={cliente} />}
            <p className="text-micro leading-snug text-gray-500">
              {t("painel.dicaFase")}
            </p>
            {/* A1: Tipo/Vínculo continuam existindo (modelo intacto), só ficam em "Avançado".
                Abre sozinho quando a fase já está ligada a um cargo ou sistema. */}
            <details key={etapa.id} className="rounded-md border bg-gray-50/60 px-2 py-1.5 text-xs" open={!!d.raiaTipo && d.raiaTipo !== "area"} data-testid="avancado-fase">
              <summary className="cursor-pointer select-none text-gray-600">{t("painel.avancado")}</summary>
              <div className="mt-2 space-y-2">
              <div className="flex gap-2 text-xs">
                <label className="min-w-0 flex-1">
                  <span className="text-gray-500">{t("painel.tipoFase")}</span>
                  <select
                    aria-label={t("painel.tipoFase")}
                    className="mt-0.5 w-full rounded-md border px-1.5 py-1"
                    value={d.raiaTipo ?? "area"}
                    onChange={(e) =>
                      alterar({
                        raiaTipo: e.target.value as "area",
                        raiaRefId: null,
                      })
                    }
                  >
                    <option value="area">{t("painel.area")}</option>
                    <option value="cargo">{t("card.cargo")}</option>
                    <option value="sistema">{t("card.sistema")}</option>
                  </select>
                </label>
                {d.raiaTipo && d.raiaTipo !== "area" && (
                  <label className="min-w-0 flex-1">
                    <span className="text-gray-500">{t("painel.vinculoFase")}</span>
                    <select
                      aria-label={t("painel.vinculoFase")}
                      className="mt-0.5 w-full rounded-md border px-1.5 py-1"
                      value={d.raiaRefId ?? ""}
                      onChange={(e) =>
                        alterar({ raiaRefId: e.target.value || null })
                      }
                    >
                      <option value="">{t("painel.escolherFluxo")}</option>
                      {(d.raiaTipo === "cargo"
                        ? cliente.cargos
                        : cliente.sistemas
                      ).map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.nome}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
                <p className="text-micro leading-snug text-gray-500">
                  {t("painel.explicaVinculo")}
                </p>
              </div>
            </details>
          </>
        )}
        <button onClick={excluir} className="flex items-center gap-1 text-xs text-red-600 hover:underline">
          <Trash2 size={12} aria-hidden="true" /> {t("painel.excluirElemento")}
        </button>
      </div>
    );
  const situacao = localizarSituacao(situacaoCusto(custo));
  const tipoAtividade = tipoAtividadeEfetivo(d);
  const infoTipo = INFO_TIPO_ATIVIDADE[tipoAtividade.tipo];
  const comp = composicaoAtividade(d, cliente);
  const temDetalhe = custo.pessoasMensal > 0 && custo.usoMensal > 0;
  const sistemasMensal = comp.sistemasMensal;
  return (
    <div className="flex min-w-0 min-h-full flex-col p-6 pb-0 text-sm max-sm:px-4 max-sm:pt-2 [&_.text-gray-500]:text-gray-600">
      <div className="space-y-4 pb-4 max-sm:space-y-3">
      <button onClick={voltar} className="text-xs text-blue-700 hover:underline max-sm:hidden">
        ← {t("comum.painelFluxo")}
      </button>

      {/* B1 — Nome + ⋯ (lixeira no menu, com confirmação + desfazer — B8). */}
      <div>
        <div className="flex items-center gap-1 max-sm:pr-12">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-600">{t("elemento.etapa")}</h2>
          <button
            onClick={() => editar(etapa.id)}
            data-testid="abrir-edicao-rapida"
            className="ml-auto flex items-center gap-1.5 rounded-md border border-blue-200 px-2.5 py-0.5 text-xs font-medium text-blue-700 hover:bg-blue-50 max-sm:hidden"
            title={t("painel.edicaoRapidaTitulo")}
          >
            <Pencil size={14} aria-hidden="true" /> {t("painel.edicaoRapida")}
          </button>
          <MenuAtividade className="ml-1 max-sm:ml-auto" excluir={excluir} />
        </div>
        <input autoComplete="off" maxLength={MAX_NOME}
          type="text"
          aria-label={t("painel.nomeElemento")}
          {...selecionarNomePadrao}
          value={d.label}
          onChange={(e) => alterar({ label: e.target.value })}
          className="-mx-1 mt-0.5 w-[calc(100%+0.5rem)] rounded-md px-1 py-0.5 text-base font-semibold break-words [hyphens:none] text-gray-900 hover:bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {fases.length > 0 && (
          <label className="mt-2 flex items-center justify-between gap-2 text-xs text-gray-600">
            {t("painel.moverParaFase")}
            <select
              className="min-w-0 max-w-[60%] rounded-md border bg-white px-2 py-1"
              value={typeof etapa.raiaId === "string" ? etapa.raiaId : ""}
              onChange={(e) => moverParaFase(e.target.value)}
            >
              <option value="" disabled>{t("painel.escolherFase")}</option>
              {fases.map((fase) => <option key={fase.id} value={fase.id}>{fase.data.label}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 flex h-4 items-center text-xs text-gray-700">
              {d.modo === "automatica" ? t("painel.tempoPessoa") : t("painel.tempoMin")}
            </span>
            <CampoNumero maximo={MAXIMO.tempoMinutos} permiteVazio valor={d.modo === "automatica" ? d.tempoMinutos : d.tempoMinutos || null} onChange={(n) => alterar({ tempoMinutos: n ?? 0 })} />
          </label>
          <label className="block">
            <span className="mb-1 flex h-4 items-center gap-1 text-xs text-gray-700">{t("painel.vezesMes")} <Dica assunto={t("painel.assuntoPremissa")} texto={formulaPremissa(custo)} testid="formula-premissa" lado="direita" /></span>
            <CampoNumero maximo={MAXIMO.vezesPorMes} ariaLabel={t("painel.vezesMes")} permiteVazio valor={d.frequenciaMensal || null} onChange={(n) => alterar({ frequenciaMensal: n ?? 0 })} />
          </label>
        </div>
        {loteFase.ids.length > 0 && Object.keys(loteFase.patch).length > 0 && (
          <div className="text-xs text-blue-700">
            {confirmandoFase ? (
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("painel.confirmarLote")}>
                <span>{t("painel.copiarValores", { n: loteFase.ids.length })}</span>
                <button className="rounded-md border px-2 py-1" onClick={() => { aplicarLote(loteFase.ids, loteFase.patch); setConfirmandoFase(false); }}>{t("comum.confirmar")}</button>
                <button onClick={() => setConfirmandoFase(false)}>{t("comum.cancelar")}</button>
              </div>
            ) : <button className="hover:underline" onClick={() => setConfirmandoFase(true)}>{t("painel.aplicarDemais")} ({loteFase.ids.length})</button>}
          </div>
        )}
      </div>

      <VinculosAtividade d={d} cliente={cliente} alterar={alterar} />

      {/* Rótulo em cima: ao lado, o seletor ficava estreito e cortava a opção ("Pessoa r"). */}
      <label className="block text-xs text-gray-700" title={`${infoTipo.descricao} ${t("painel.soClassifica")}`}>
        <span className="mb-1 block">{t("legenda.tipo")} <span className="text-gray-500">({t("painel.desenho")})</span></span>
        <span className="flex min-w-0 items-center gap-2">
          <IconeTipoAtividade {...tipoAtividade} decorativo />
          <select
            data-testid="seletor-tipo"
            className="w-full min-w-0 flex-1 rounded-md border bg-white px-2 py-1 text-xs"
            value={d.tipoAtividade ?? ""}
            onChange={(e) => {
              const valor = e.target.value;
              definirTipoAtividade(etapa.id, ehTipoAtividade(valor) ? valor : undefined);
            }}
          >
            <option value="">{tipoAtividade.sugerido ? `${infoTipo.rotulo} (${t("painel.sugerido")})` : t("painel.automaticoSugerido")}</option>
            {ORDEM_TIPOS_ATIVIDADE.map((tipo) => (
              <option key={tipo} value={tipo}>{INFO_TIPO_ATIVIDADE[tipo].rotulo}</option>
            ))}
          </select>
        </span>
      </label>

      <TaxaDaAtividade d={d} cliente={cliente} custo={custo} alterar={alterar} />
      </div>

      {/* B6 — Custo fixo no rodapé (sticky): grande /mês + ano · h/mês · por execução; detalhe só se >1 componente.
          B7 — mensalidade de sistemas e recursos: contam 1× no fluxo, não na atividade. */}
      <div
        data-testid="custo-atividade"
        className="sticky bottom-0 z-10 -mx-6 mt-auto border-t border-gray-200 bg-white/95 px-6 py-3 backdrop-blur max-sm:-mx-4 max-sm:px-4 max-sm:py-2"
      >
        <div className="flex items-center gap-1 text-xs text-gray-700 max-sm:sr-only">
          <span className="font-medium">{ROTULO_CUSTO_CARD} {t("painel.daAtividade")}</span>
          <Dica assunto={t("painel.assuntoCusto")} texto={`${REGRA_CUSTO_CARD}\n${REGRA_PESSOAS}`} />
        </div>
        <div className="tabular-nums whitespace-nowrap">
          <span data-testid="custo-atividade-mensal" className="numero-heroi text-gray-900">
            {situacao.estado === "completo" ? formatarBRL(custo.mensal) : situacao.texto}
          </span>
          {situacao.estado === "completo" && <span className="text-sm text-gray-700">{t("unidade.porMes")}</span>}
        </div>
        {situacao.estado === "completo" && (
          <div data-testid="custo-atividade-linha" className="text-xs tabular-nums text-gray-700">
            {formatarBRL(custo.anual, "ano")} · {formatarHoras(custo.horasMes)}{t("unidade.porMes")} · {formatarBRL(custo.porExecucao)} {t("painel.porExecucao")}
          </div>
        )}
        {temDetalhe && (
          <div data-testid="custo-atividade-detalhe" className="mt-0.5 text-xs tabular-nums text-gray-600">
            {t("painel.pessoas")} {formatarBRL(custo.pessoasMensal)} · {t("painel.sistemasPorUso")} {formatarBRL(custo.usoMensal)}
          </div>
        )}
        {sistemasMensal > 0 && (
          <p data-testid="nota-sistemas-etapa" className="max-sm:hidden mt-1 text-xs text-gray-600">
            {t("painel.mensalidadeSistemas")} ({formatarBRL(sistemasMensal, "mês")}): {t("painel.contaNoFluxo")}
          </p>
        )}
        {comp.recursos.length > 0 && (
          <p data-testid="nota-equipamentos-etapa" className="max-sm:hidden mt-1 text-xs text-gray-600">
            {t("composicao.equipamentos")}{comp.recursosMensal > 0 ? ` (≈ ${formatarBRL(comp.recursosMensal, "mês")})` : ""}: {t("painel.contamNoFluxo")}
          </p>
        )}
      </div>
    </div>
  );
}

/** B8 — Ações da atividade no ⋯ (por ora: excluir, com confirmação e desfazer). */
function MenuAtividade({ excluir, className = "" }: { excluir: () => void; className?: string }) {
  const { t } = useI18n();
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setAberto(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setAberto(false);
      ref.current?.querySelector<HTMLElement>(":scope > button")?.focus();
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", esc, true);
    };
  }, [aberto]);
  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        onClick={() => setAberto((a) => !a)}
        aria-haspopup="menu"
        aria-expanded={aberto}
        data-testid="menu-atividade"
        title={t("painel.maisAcoesAtividade")}
        aria-label={t("painel.maisAcoesAtividade")}
        className="rounded-md p-1 text-gray-600 hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <MoreHorizontal size={16} aria-hidden="true" />
      </button>
      {aberto && (
        <div role="menu" aria-label={t("painel.acoesAtividade")} className="absolute right-0 top-7 z-30 w-44 rounded-md border border-gray-200 bg-white py-1 shadow-lg">
          <button
            role="menuitem"
            autoFocus
            onClick={() => {
              setAberto(false);
              excluir();
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-red-700 hover:bg-red-50 focus:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
          >
            <Trash2 size={14} aria-hidden="true" /> {t("painel.excluirAtividade")}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Resumo consolidado da fase (nó raia) selecionada (mesma tipografia do card Processo consolidado):
 * total/mês no topo e, abaixo, quantidade + custo de Gente, Recursos e Sistemas.
 */
function ResumoDaRaia({ raiaId, cenario, nome, cliente }: { raiaId: string; cenario: Cenario; nome: "atual" | "proposto"; cliente: Cliente }) {
  const { t } = useI18n();
  const r = resumirRaia(cenario, raiaId, cliente, nome);
  if (r.atividades === 0 && r.subprocessos === 0)
    return <p className="text-xs text-gray-500" data-testid="resumo-raia">{t("painel.nenhumaNaFase")}</p>;
  const linha = (rotulo: string, qtd: number, valor: number, testid: string, dica?: string) => (
    <div className="flex justify-between gap-3" data-testid={testid} title={dica}>
      <dt className="text-gray-500">{rotulo}</dt>
      <dd className="tabular-nums text-gray-800">
        <span className="text-gray-500">{qtd} ·</span> {formatarBRL(valor)}
      </dd>
    </div>
  );
  const notas = [
    r.subprocessos > 0 && plural(r.subprocessos, t("painel.nome.subprocesso"), t("painel.subprocessos")),
    r.raiasInternas > 0 && `${plural(r.raiasInternas, t("painel.faseInterna"), t("painel.fasesInternas"))} ${t("painel.noQuadro")}`,
  ].filter(Boolean);
  return (
    <section aria-label={t("painel.resumoFase")} data-testid="resumo-raia" className="rounded-lg border bg-white text-xs">
      <div className="px-2 py-1.5">
        <span className="block text-micro uppercase tracking-wide text-gray-500" title={t("painel.custoFaseDica")}>{t("custo.card.rotulo")}{t("unidade.porMes")}</span>
        <span className="font-semibold tabular-nums text-gray-900" data-testid="resumo-raia-total">{r.totalMensal > 0 ? formatarBRL(r.totalMensal, "mês") : t("painel.semDadosCusto")}</span>
        <span className="block text-gray-500">{t("painel.atividadesComCusto", { n: r.atividades - r.incompletas, total: r.atividades })}</span>
        <span className="tabular-nums text-gray-500">{formatarHoras(r.horasMes)}{t("unidade.porMes")}</span>
      </div>
      <div className="space-y-1.5 border-t px-2 pb-2 pt-1.5">
        <dl className="space-y-0.5">
          <div className="flex justify-between gap-3" data-testid="resumo-raia-atividades">
            <dt className="text-gray-500">{t("painel.atividades")}</dt>
            <dd className="tabular-nums text-gray-800">{r.atividades}</dd>
          </div>
          {linha(t("composicao.gente"), r.gente, r.parcelas.gente, "resumo-raia-gente", t("painel.dicaGente"))}
          {linha(t("composicao.equipamentos"), r.recursos, r.parcelas.recursos, "resumo-raia-recursos", t("painel.dicaEquipamentos"))}
          {linha(t("card.sistemas"), r.sistemas, r.parcelas.sistemas, "resumo-raia-sistemas", t("painel.dicaSistemas"))}
          <div className="flex justify-between gap-3" title={t("painel.dicaTempoCiclo")}>
            <dt className="text-gray-500">{t("painel.tempoPorCiclo")}</dt>
            <dd className="tabular-nums text-gray-800">{formatarDuracao(r.cicloMinutos)}</dd>
          </div>
        </dl>
        {r.recursos > 0 && <p className="text-micro text-gray-500">{t("painel.equipamentosForaDireto")}</p>}
        <BarraModos modos={r.modos} total={r.atividades} />
        {(notas.length > 0 || r.incompletas > 0) && (
          <div className="flex flex-wrap justify-between gap-x-2 text-micro text-gray-500">
            {notas.length > 0 && <span>{notas.join(" · ")}</span>}
            {r.incompletas > 0 && (
              <span className="text-amber-700" title={t("painel.totalSubestimado")}>
                ⚠ {plural(r.incompletas, t("lente.incompleta"), t("lente.incompletas"))}
              </span>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/** Barra fina com a proporção de atividades por modo (Manual/Híbrida/Assistida pelo sistema/Automática) + legenda só dos modos presentes. */
function BarraModos({ modos, total }: { modos: Record<ModoExecucao, number>; total: number }) {
  if (total === 0) return null;
  const presentes = ORDEM_MODOS.filter((m) => modos[m] > 0);
  return (
    <div data-testid="resumo-raia-modos" className="space-y-1 pt-0.5">
      <div className="flex h-1.5 overflow-hidden rounded-md bg-gray-100" aria-hidden="true">
        {presentes.map((m) => (
          <div key={m} style={{ width: `${(modos[m] / total) * 100}%`, background: INFO_MODO[m].cor }} />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-2 text-micro text-gray-500">
        {presentes.map((m) => (
          <span key={m} className="inline-flex items-center gap-1" title={INFO_MODO[m].descricao}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: INFO_MODO[m].cor }} />
            {INFO_MODO[m].rotulo} {modos[m]}
          </span>
        ))}
      </div>
    </div>
  );
}
