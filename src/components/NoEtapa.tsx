"use client";

import { memo } from "react";
import { NomeInline } from "./NomeInline";
import { TituloCanvas } from "./TituloCanvas";
import dynamic from "next/dynamic";
import { Handle, NodeToolbar, Position, useStore, type NodeProps } from "reactflow";
import { HANDLE_ENTRADA_TOPO, HANDLE_SAIDA_BAIXO } from "@/lib/elementos";
import { Clock, Monitor, Plus, Sparkles, Zap } from "lucide-react";
import { COR_MARCA, INFO_MARCA } from "@/lib/coloracao";
import { identidadeCargo } from "@/lib/coresCargo";
import { situacaoCusto } from "@/lib/custos";
import { formatarDuracao, formatarNumero, variacaoDeCusto } from "@/lib/formato";
import { brl as formatarBRL, brlCanvas as formatarBRLCanvas } from "@/lib/i18n/formato";
import { localizarSituacao, nomeCalculado, tituloSugestao } from "@/lib/i18n/calculo";
import { T, useI18n } from "./IdiomaProvider";
import { focoLente } from "@/lib/lente";
import { fonteQueCabe, fonteTituloAtividade, fonteValorDistante, nivelDetalhe, tamanhoPontoDistante, zoomArredondado } from "@/lib/lod";
import { resumirLogos } from "@/lib/logos-sistemas";
import { INFO_MODO } from "@/lib/modos";
import { composicaoAtividade, tooltipComposicao } from "@/lib/composicao";
import { adicionarProxima } from "@/lib/proximaAtividade";
import { usePreferencias } from "@/lib/preferencias";
import { useBlueprint, useClienteAtual } from "@/lib/store";
import { INFO_TIPO_ATIVIDADE, tipoAtividadeEfetivo } from "@/lib/tipoAtividade";
import type { EtapaData } from "@/lib/tipos";
import { useContextoCanvas, useRenomeacao } from "./ContextoCanvas";
import IconeTipoAtividade from "./IconeTipoAtividade";
import LogoSistema from "./LogoSistema";

const EdicaoRapida = dynamic(() => import("./EdicaoRapida"), { ssr: false, loading: () => <span className="rounded-md bg-white p-2 text-xs shadow"><T k="edicao.carregando" /></span> });

function Editor({ id, data }: { id: string; data: EtapaData }) {
  const cliente = useClienteAtual();
  return cliente ? <EdicaoRapida id={id} data={data} cliente={cliente} /> : null;
}

// UX-nota: entre ponto × ocultar; escolhido o ponto, que mantém a pendência localizável por caixa.
/** Custo pendente: ponto âmbar discreto na face; o que falta fica no tooltip. `tamanho` (px no desenho) só no resumo de longe. */
function PontoPendente({ texto, testId, tamanho }: { texto: string; testId?: string; tamanho?: number }) {
  const { t } = useI18n();
  return (
    <span
      role="img"
      aria-label={t("card.pendente")}
      title={texto}
      data-testid={testId}
      className="block h-2.5 w-2.5 shrink-0 self-center rounded-full bg-amber-400"
      style={tamanho ? { width: tamanho, height: tamanho } : undefined}
    />
  );
}

/**
 * Card da atividade no canvas: modo (cor + ícone), nome, cargo, logos, tempo e custo mensal (ou ponto de pendência).
 * O custo fica na caixa, mas discreto (cinza, sem cor de destaque nem selo de alerta).
 * De longe (LOD) vira resumo legível: título e R$/mês (a cor indica o modo). Marcas sutis: ponto de Atual/Proposto,
 * borda sólida e raio para oportunidade.
 */
/** Largura útil do texto no card (w-52, menos borda e respiros). */
const LARGURA_TEXTO_CARD = 184;

function NoEtapa({ id, data, selected }: NodeProps<EtapaData>) {
  const { t } = useI18n();
  const ROTULO_CUSTO_CARD = t("custo.card.rotulo");
  const REGRA_CUSTO_CARD = t("custo.card.regra");
  const { tetoTitulo, previa, clienteCalculos, classes, lenteCargoId, deltaEtapas, custos } = useContextoCanvas();
  const encerrarRenomeacao = useRenomeacao(id);
  const cliente = previa?.cliente ?? clienteCalculos;
  const selo = identidadeCargo(data.cargoId, cliente?.cargos ?? []);
  const zoom = useStore((s) => zoomArredondado(s.transform[2]));
  const nivel = nivelDetalhe(zoom);
  const fonteTitulo = useStore((s) => fonteTituloAtividade(s.transform[2], tetoTitulo));
  // Auditoria #10: o texto miúdo do card completo compensa o zoom (até +16%) para ficar com ~11 px na tela.
  const fonteMiuda = Math.round(11 * Math.min(1.16, Math.max(1, 1 / zoom)) * 10) / 10;
  const fonteValor = fonteValorDistante(fonteTitulo);
  const editando = usePreferencias((s) => !previa && s.editandoId === id);
  const custo = custos.get(id);
  if (!custo) return null;
  // v0.5.10: o tooltip do título repete o trio do painel (Gente · Recursos · Sistemas); a face continua limpa.
  const nomeCard = nomeCalculado(custo.nome);
  const dica = cliente ? tooltipComposicao(nomeCard, composicaoAtividade(data, cliente)) : `${nomeCard} (${t("card.duploCliqueRenomear")})`;
  const logos = resumirLogos(custo.sistemas);
  const modo = INFO_MODO[data.modo] ?? INFO_MODO.manual;
  const semPessoa = data.modo === "automatica" && custo.tempoMinutos === 0;
  const quem = semPessoa
    ? t("card.semPessoa")
    : (custo.cargoNome ?? (custo.origemCustoHora === "manual" ? t("card.semCargoManual") : t("card.semCargo")));
  const situacao = localizarSituacao(situacaoCusto(custo));
  const tipoAtividade = tipoAtividadeEfetivo(data);
  const completo = situacao.estado === "completo";
  const detalhe = `${formatarDuracao(custo.tempoMinutos)} × ${formatarNumero(custo.frequenciaMensal)}${t("unidade.porMes")} · ${formatarBRL(custo.custoHora, "h")}`;
  const classe = classes.get(id);
  const foco = focoLente({ type: "etapa", data }, lenteCargoId);
  const distante = nivel === "distante";
  const presenca = classe?.presenca && classe.presenca !== "igual" ? INFO_MARCA[classe.presenca] : null;
  // A2 — Proposto aberto: diferença de custo direto vs. o atual (compararCenarios). Sem selo quando igual.
  const dif = deltaEtapas.get(id);
  const difTexto = dif
    ? dif.status === "nova"
      ? `${t("card.nova")} ↑ ${formatarBRLCanvas(Math.abs(dif.delta))}`
      : Math.abs(dif.delta) < 0.005
        ? null
        : `${variacaoDeCusto(-dif.delta).seta} ${formatarBRLCanvas(Math.abs(dif.delta))}`
    : null;
  const difTitulo = dif
    ? dif.status === "nova"
      ? `${t("card.novaSobe")} ${formatarBRL(Math.abs(dif.delta), "mês")}`
      : `${t("card.vsAtual")}: ${dif.delta < 0 ? t("delta.economia") : t("delta.aumento")} ${formatarBRL(Math.abs(dif.delta), "mês")}`
    : "";
  const difCor = !dif ? "" : dif.delta < 0 ? "bg-economia-fundo text-economia-escuro ring-emerald-300" : dif.delta > 0 ? "bg-red-50 text-red-700 ring-red-300" : "bg-gray-50 text-gray-600 ring-gray-300";
  const difTextoCor = !dif || dif.delta === 0 ? "text-gray-600" : dif.delta < 0 ? "text-economia-escuro" : "text-red-700";
  const valorTexto = formatarBRLCanvas(custo.mensal);
  const tempoTexto = custo.tempoMinutos > 0 ? formatarDuracao(custo.tempoMinutos) : null;
  const sistemasTexto = custo.sistemas.length
    ? custo.sistemas.length > 2
      ? `${custo.sistemas.slice(0, 2).map((s) => s.nome).join(", ")} +${custo.sistemas.length - 2}`
      : custo.sistemas.map((s) => s.nome).join(", ")
    : t("card.semSistema");
  const sistemasTitulo = custo.sistemas.length
    ? `${custo.sistemas.length > 1 ? t("card.sistemas") : t("card.sistema")}: ${custo.sistemas.map((s) => s.nome).join(", ")}`
    : t("card.sistemaNenhum");
  const anel = `${selected ? "ring-2 ring-blue-300" : ""} ${foco === "destaque" ? "ring-4 ring-blue-500/70" : ""}`;

  return (
    <div
      data-modo={data.modo}
      data-lod={nivel}
      data-foco={foco}
      data-presenca={classe?.presenca ?? undefined}
      data-rascunho={classe?.rascunho ? "sim" : undefined}
      data-oportunidade={classe?.oportunidade ? "sim" : undefined}
      className={`relative grid w-52 rounded-lg border bg-white shadow-sm text-left transition-opacity ${anel}`}
      style={{
        borderColor: modo.cor,
        borderLeftWidth: 5,
        background: modo.fundo,
        borderStyle: "solid",
        opacity: foco === "esmaecido" ? 0.22 : 1,
      }}
    >
      <Handle type="target" isConnectableStart={false} position={Position.Left} className="z-[2]" title={t("alca.entrada")} />
      <Handle id={HANDLE_ENTRADA_TOPO} type="target" isConnectableStart={false} position={Position.Top} className="z-[2]" title={t("alca.entradaCima")} />
      {(presenca || classe?.oportunidade || data.sugestaoAplicada) && (
        <span className="absolute -right-1.5 -top-1.5 z-[2] flex items-center gap-0.5" data-testid="marcas-card">
          {data.sugestaoAplicada?.antes && Number.isFinite(data.sugestaoAplicada.antes.tempoMinutos) && (
            <span
              data-testid="marca-sugestao"
              title={t("card.sugestaoTitulo", { titulo: tituloSugestao(data.sugestaoAplicada), tempo: formatarDuracao(data.sugestaoAplicada.antes.tempoMinutos) })}
              className="flex h-4 w-4 items-center justify-center rounded-full bg-white ring-1 ring-blue-300"
            >
              <Sparkles size={10} aria-label={t("card.sugestaoAria")} className="text-blue-600" />
            </span>
          )}
          {classe?.oportunidade && (
            <span
              title={`${INFO_MARCA.oportunidade.rotulo}: ${INFO_MARCA.oportunidade.descricao}`}
              className="flex h-4 w-4 items-center justify-center rounded-full bg-white ring-1 ring-amber-300"
            >
              <Zap size={10} aria-label={t("ponto.oportunidade")} style={{ color: INFO_MARCA.oportunidade.cor }} />
            </span>
          )}
          {presenca && (
            <span
              role="img"
              aria-label={presenca.rotulo}
              title={`${t("card.ponto")} ${COR_MARCA[classe!.presenca as keyof typeof COR_MARCA]} — ${presenca.rotulo}: ${presenca.descricao}`}
              className="block h-3 w-3 rounded-full ring-2 ring-white"
              style={{ background: presenca.cor }}
            />
          )}
        </span>
      )}
      {difTexto && !distante && (
        // Selo fora do fluxo do layout (absoluto, na borda de baixo): o tamanho do nó não muda no Proposto.
        <span
          data-testid="delta-atividade"
          data-sinal={dif!.delta < 0 ? "economia" : "aumento"}
          title={difTitulo}
          className={`absolute right-1 bottom-0 z-[3] translate-y-1/2 whitespace-nowrap rounded-full px-1.5 leading-4 tabular-nums ring-1 ${difCor}`}
          style={{ fontSize: 11 }}
        >
          {difTexto}
          <span className="sr-only">{t("card.porMesVsAtual")}</span>
        </span>
      )}
      {distante && !encerrarRenomeacao && (
        // As duas faces ocupam a mesma célula. O card cresce se o resumo de três linhas precisar de espaço.
        <div
          data-testid="resumo-distante"
          title={`${nomeCard} · ${INFO_TIPO_ATIVIDADE[tipoAtividade.tipo].rotulo} · ${completo ? `${formatarBRL(custo.mensal, "mês")} (${ROTULO_CUSTO_CARD.toLowerCase()})` : situacao.texto}`}
          className="col-start-1 row-start-1 z-[1] min-w-0 rounded-lg px-2 py-1.5"
        >
          <TituloCanvas nome={nomeCard} testId="titulo-distante" className="font-semibold leading-[1.3] tracking-tight" fonte={fonteTitulo} />
          {/* Valor inteiro; o período pode ir à próxima linha para não vazar no zoom mínimo. */}
          <div
            className="mt-1 flex flex-wrap items-baseline gap-x-1 leading-[1.25] tabular-nums"
            style={{ fontSize: fonteValor }}
            data-testid="badge-custo"
            data-situacao={situacao.estado}
          >
            {completo ? (
              <>
                <span data-testid="valor-distante" className="whitespace-nowrap font-medium text-gray-600">
                  {formatarBRLCanvas(custo.mensal)}
                </span>
                {difTexto ? (
                  // De longe a etiqueta ocupa a linha do "/mês", dentro do card: na borda ela cobria o conector de baixo.
                  <span data-testid="delta-atividade" data-sinal={dif!.delta < 0 ? "economia" : "aumento"} title={difTitulo} className={`whitespace-nowrap font-semibold ${difTextoCor}`} style={{ fontSize: fonteQueCabe(difTexto, LARGURA_TEXTO_CARD, fonteValor, true) }}>
                    {difTexto}
                    <span className="sr-only">{t("card.porMesVsAtual")}{dif!.status === "nova" ? ` (${t("card.atividadeNova")})` : ""}</span>
                  </span>
                ) : (
                  <span className="whitespace-nowrap font-medium text-gray-600">{t("unidade.porMes")}</span>
                )}
              </>
            ) : (
              // UX-nota: entre fixo × escalar; escolhido escalar com a fonte do valor (≈0,6em), para o ponto não sumir de longe.
              <PontoPendente texto={situacao.texto} testId="valor-distante" tamanho={tamanhoPontoDistante(fonteValor)} />
            )}
          </div>
          {/* v0.7.0 — Sem linha de modo de longe: a cor da borda/fundo já indica o modo (e o tooltip o nomeia). */}
        </div>
      )}
      {/* A face completa mantém a altura mínima do card durante o zoom. */}
      <div className={`col-start-1 row-start-1 min-w-0 ${distante && !encerrarRenomeacao ? "invisible" : ""}`} aria-hidden={(distante && !encerrarRenomeacao) || undefined}>
        <>
          {!distante && (
            <div className="absolute right-3 top-2.5 flex rounded-md border border-gray-200 bg-white/80 p-0.5">
              <IconeTipoAtividade {...tipoAtividade} tamanho={12} />
            </div>
          )}
          <div className="pl-3 pr-9 pt-2">
            {encerrarRenomeacao ? (
              <div className="text-sm">
                <NomeInline id={id} nome={data.label} fechar={encerrarRenomeacao} rotulo={t("card.nomeNoCartao")} />
              </div>
            ) : distante ? (
              // Reserva a altura da grade sem montar outro título ou observar sua largura.
              <span aria-hidden="true" className="block" style={{ height: "var(--altura-titulo, 19.25px)" }} />
            ) : (
              <TituloCanvas reservarAltura nome={nomeCard} dica={dica} testId="titulo-caixa" className="font-medium leading-snug" fonte={14} />
            )}
          </div>
          <div className="px-3 pt-1 flex items-center gap-1 text-micro text-gray-600" style={{ fontSize: fonteMiuda }} title={INFO_TIPO_ATIVIDADE[tipoAtividade.tipo].descricao}>
            {INFO_TIPO_ATIVIDADE[tipoAtividade.tipo].rotulo}
          </div>
          {/* Bloco 2 — cargo (Gente), sistema e tempo visíveis na face, cada valor com ícone e rótulo (sr-only + tooltip). */}
          <dl className="px-3 pt-1 space-y-0.5 text-micro leading-4 text-gray-600" style={{ fontSize: fonteMiuda }} data-testid="detalhes-card">
            <div className="flex min-w-0 items-center gap-1" data-testid="card-cargo" title={`${t("card.cargoGente")}: ${quem}`}>
              <dt className="sr-only">{t("card.cargo")}</dt>
              <dd className="flex min-w-0 items-center gap-1">
                {!semPessoa && <span title={selo.nome} className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md px-0.5 text-micro font-semibold text-gray-700" style={{ backgroundColor: selo.cor, fontSize: fonteMiuda }}>{selo.iniciais}</span>}
                <span className="min-w-0 truncate">{quem}</span>
              </dd>
              {tempoTexto && (
                <>
                  <dt className="sr-only">{t("card.tempoPorExecucao")}</dt>
                  <dd
                    className="ml-auto flex shrink-0 items-center gap-0.5 pl-1 tabular-nums text-gray-600"
                    title={`${t("card.tempoPorExecucao")}: ${tempoTexto} · ${formatarNumero(custo.frequenciaMensal)}×${t("unidade.porMes")}`}
                    data-testid="card-tempo"
                  >
                    <Clock size={11} aria-hidden="true" />
                    {tempoTexto}
                  </dd>
                </>
              )}
            </div>
            <div className="flex min-w-0 items-center gap-1" data-testid="card-sistema" title={sistemasTitulo}>
              <dt className="sr-only">{t("card.sistema")}</dt>
              <dd className="flex min-w-0 items-center gap-1">
                {logos.visiveis.length > 0 ? (
                  <span className="flex shrink-0 items-center gap-0.5" aria-label={t("card.sistemasVinculados")}>
                    {logos.visiveis.slice(0, 2).map((s) => <LogoSistema key={s.id} sistema={s} tamanho={14} />)}
                  </span>
                ) : (
                  <Monitor size={11} aria-hidden="true" className="shrink-0 text-gray-500" />
                )}
                <span className={`min-w-0 truncate ${custo.sistemas.length ? "" : "text-gray-600"}`}>{sistemasTexto}</span>
              </dd>
            </div>
          </dl>
          <div
            className="px-3 pb-2 pt-1 flex items-center justify-between gap-2"
            data-testid={distante ? undefined : "badge-custo"}
            data-situacao={situacao.estado}
            title={`${completo ? `${ROTULO_CUSTO_CARD}: ${detalhe} = ${formatarBRL(custo.mensal, "mês")}` : `${situacao.texto}. ${detalhe}`}\n${REGRA_CUSTO_CARD}`}
          >
            {completo ? (
              <span className="text-xs leading-5 text-gray-600 tabular-nums whitespace-nowrap">
                <span className="sr-only">{ROTULO_CUSTO_CARD}: </span>
                {valorTexto}<span className="text-gray-600">{t("unidade.porMes")}</span>
              </span>
            ) : (
              // h-5: mesma altura da linha do valor, para o tamanho do nó não mudar com a pendência.
              <span className="flex h-5 items-center gap-1 text-micro text-amber-800">
                <PontoPendente texto={situacao.texto} />
                {situacao.estado === "vazio" && t("card.semDados")}
              </span>
            )}
            {/* Bloco 2 — rótulo curto e visível do que o valor representa (a regra completa fica no tooltip). */}
            <span className="shrink-0 text-micro text-gray-600" style={{ fontSize: fonteMiuda }} aria-hidden="true" data-testid="rotulo-custo-card">
              {ROTULO_CUSTO_CARD.toLowerCase()}
            </span>
          </div>
        </>
      </div>
      <Handle type="source" position={Position.Right} className="z-[2]" title={t("alca.saida")} />
      <Handle id={HANDLE_SAIDA_BAIXO} type="source" position={Position.Bottom} className="z-[2]" title={t("alca.saidaBaixo")} />
      {!previa && selected && !editando && cliente && (
        <button
          type="button"
          data-testid="proxima-atividade"
          aria-label={t("card.proxima")}
          title={t("card.proximaTitulo")}
          onClick={(e) => {
            e.stopPropagation();
            const antes = useBlueprint.getState();
            let novoId: string | null = null;
            antes.atualizarCenarioAberto((c) => {
              const r = adicionarProxima(c, id);
              if (!r) return c;
              novoId = r.novoId;
              return r.cenario;
            });
            if (novoId) antes.selecionar({ etapaSelecionadaId: novoId });
          }}
          className="nodrag nopan absolute -bottom-4 -right-4 flex h-8 w-8 items-center justify-center rounded-full border border-blue-300 bg-white text-blue-700 shadow-sm hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <Plus size={16} aria-hidden="true" />
        </button>
      )}
      {editando && cliente && (
        <NodeToolbar isVisible position={Position.Bottom} offset={8} style={{ zIndex: 6 }}>
          <Editor id={id} data={data} />
        </NodeToolbar>
      )}
    </div>
  );
}

export default memo(NoEtapa, (a, b) => a.id === b.id && a.data === b.data && a.type === b.type && a.selected === b.selected);
