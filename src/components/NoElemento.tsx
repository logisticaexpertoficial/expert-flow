"use client";

import { criarFluxoDoSubprocesso } from "@/lib/criarSubprocesso";
import { memo, useLayoutEffect, useRef } from "react";
import { Handle, Position, NodeResizer, useStore, type NodeProps } from "reactflow";
import { useBlueprint } from "@/lib/store";
import { contarIncompletas, resumoCenario } from "@/lib/custos";
import { formatarDuracao, plural } from "@/lib/formato";
import { brl as formatarBRL, brlCanvas as formatarBRLCanvas } from "@/lib/i18n/formato";
import { useI18n } from "./IdiomaProvider";
import { chaveFase, useFasesRecolhidas } from "@/lib/fasesRecolhidas";
import { focoLente, subprocessoTemCargo } from "@/lib/lente";
import { fonteDistante, fonteNomeRaia, fonteQueCabe, fonteRotuloElemento, fonteTituloAtividade, fonteValorDistante, larguraCalhaRaia, nivelDetalhe, zoomArredondado } from "@/lib/lod";
import { HANDLE_DECISAO_NAO, HANDLE_ENTRADA_TOPO, HANDLE_SAIDA_BAIXO, tamanhoNo, tipoDoNo } from "@/lib/elementos";
import { erroReferencia } from "@/lib/subprocessos";
import type { Cenario, EtapaData } from "@/lib/tipos";
import { useContextoCanvas, useRenomeacao } from "./ContextoCanvas";
import { NomeInline } from "./NomeInline";
import { TituloCanvas } from "./TituloCanvas";
import { RAIA_MINIMA } from "@/lib/raias";

/** Respiro (px na tela) entre o último texto do cabeçalho da fase e a divisa de baixo. */
const FOLGA_DIVISA = 8;
/** Menor letra (px na tela) no cabeçalho da fase: linha que não cabe com isso some e fica na dica. */
const LETRA_MINIMA_TELA = 7;
/** Ordem em que as linhas secundárias cedem o lugar quando falta altura. */
const LINHAS_DISPENSAVEIS = ["delta-raia", "rotulo-custo-raia", "ciclo-raia", "rollup-raia-sem-dados", "rollup-raia"];

function calcularCalha(cenarioAberto: Cenario | undefined, id: string) {
  if (!cenarioAberto) return larguraCalhaRaia(null);
  const eu = cenarioAberto.nodes.find((n) => n.id === id);
  if (!eu) return larguraCalhaRaia(null);
  const t = tamanhoNo(eu);
  let primeiro: number | null = null;
  for (const n of cenarioAberto.nodes) {
    if (n.id === id || tipoDoNo(n) === "raia") continue;
    const cy = n.position.y + tamanhoNo(n).altura / 2;
    const dx = n.position.x - eu.position.x;
    if (cy < eu.position.y || cy > eu.position.y + t.altura || dx < 0 || dx > t.largura) continue;
    primeiro = primeiro === null ? dx : Math.min(primeiro, dx);
  }
  return larguraCalhaRaia(primeiro);
}

function NoElemento({
  id,
  data,
  type,
  selected,
}: NodeProps<EtapaData>) {
  const { idioma, t } = useI18n();
  const { tetoTitulo, previa, clienteCalculos, rollupRaias, deltaRaias, lenteCargoId } = useContextoCanvas();
  const encerrarRenomeacao = useRenomeacao(id);
  const selecionar = useBlueprint((s) => s.selecionar);
  const selecionarNos = useStore((s) => s.addSelectedNodes);
  const cliente = type === "subprocesso" ? previa?.cliente ?? clienteCalculos : undefined;
  const fluxoId = useBlueprint((s) => s.fluxoId);
  const nomeCenario = useBlueprint((s) => previa?.nomeCenario ?? s.cenario);
  const zoom = useStore((s) => zoomArredondado(s.transform[2]));
  // Usa 24 px na tela para garantir 22 px de captura mesmo com o arredondamento do navegador.
  const pegaDecisao = useStore((s) => type === "decisao" ? 24 / (Math.floor(s.transform[2] * 20) / 20) : undefined);
  const classeHandle = type === "decisao" ? "z-[2] pega-decisao" : "z-[2]";
  const distante = nivelDetalhe(zoom) === "distante";
  const fonte = fonteDistante(zoom);
  const fonteTitulo = useStore((s) => type === "subprocesso" ? fonteTituloAtividade(s.transform[2], tetoTitulo) : 14);
  const fonteRaia = useStore((s) => type === "raia" ? fonteNomeRaia(s.transform[2]) : undefined);
  const chaveRecolher = chaveFase(fluxoId ?? "", id);
  const recolhida = useFasesRecolhidas((s) => !previa && type === "raia" && s.ids.has(chaveRecolher));
  const alternarRecolhida = useFasesRecolhidas((s) => s.alternar);
  const foco = focoLente(
    { type, data },
    lenteCargoId,
    type === "subprocesso" && !!lenteCargoId && !!cliente &&
      subprocessoTemCargo(data.fluxoRefId, lenteCargoId, cliente, nomeCenario === "proposto" ? "proposto" : "atual"),
  );
  const ref = cliente?.fluxos.find((f) => f.id === data.fluxoRefId);
  const refCenario =
    ref &&
    (nomeCenario === "proposto" ? (ref.proposto ?? ref.atual) : ref.atual);
  const resumoRef = refCenario && cliente ? resumoCenario(refCenario, cliente) : null;
  const incompletasRef = resumoRef ? contarIncompletas(resumoRef) : 0;
  const podeAbrir = !!(
    cliente &&
    ref &&
    (previa || !erroReferencia(cliente, fluxoId ?? "", ref.id))
  );
  const abrir = () => {
    if (!podeAbrir || !ref) return;
    if (previa) previa.abrirFluxo(ref.id);
    else useBlueprint.getState().abrirSubprocesso(ref.id);
  };
  const raia = type === "raia";
  const circulo = type === "inicio" || type === "fim";
  const decisao = type === "decisao";
  const cor = selected ? "#2563eb" : foco === "destaque" ? "#2563eb" : "#64748b";
  const rollup = raia ? rollupRaias.get(id) : undefined;
  const delta = raia ? deltaRaias.get(id) : undefined;
  // Dica do cabeçalho: repete tudo o que as linhas mostram, porque linha escondida por falta de espaço leva a própria dica junto.
  const textoIncompletas = rollup?.incompletas
    ? rollup.incompletas === 1 ? t("raia.umaIncompleta") : t("raia.variasIncompletas", { n: rollup.incompletas })
    : "";
  const incompletas = textoIncompletas ? `⚠ ${textoIncompletas}: ${t("raia.subestimado")}.` : null;
  const dicaFase = rollup || delta !== undefined
    ? [
        data.label,
        rollup && rollup.mensal > 0 ? `${t("raia.custoDireto")}: ${formatarBRL(rollup.mensal, "mês")}` : null,
        rollup && rollup.atividades > 0 && rollup.mensal <= 0 ? `${t("raia.custoDireto")}: ${t("raia.semDados")}` : null,
        incompletas,
        rollup && rollup.cicloMinutos > 0 ? `${t("raia.cicloTitulo")}: ${formatarDuracao(rollup.cicloMinutos)}` : null,
        delta !== undefined && Math.abs(delta) >= 0.005
          ? `${delta < 0 ? t("delta.economia") : t("delta.aumento")} ${formatarBRL(Math.abs(delta), "mês")} ${t("raia.vsAtualMaiusculo")}`
          : null,
      ].filter(Boolean).join("\n")
    : undefined;
  // Calha do nome da fase (nó raia): 232 px no desenho, mas nunca por baixo do 1º elemento da raia (fluxos importados).
  const calha = useBlueprint((s) => {
    if (!raia) return 0;
    const fluxo = previa ? undefined : s.dados?.clientes.find((c) => c.id === s.clienteId)?.fluxos.find((f) => f.id === s.fluxoId);
    return calcularCalha(previa?.cenario ?? (nomeCenario === "proposto" ? fluxo?.proposto ?? fluxo?.atual : fluxo?.atual), id);
  });

  // O cabeçalho (nome em 2 linhas + valores) nunca encosta na divisa: se passa da altura da fase, encolhe junto.
  const cabecalho = useRef<HTMLDivElement>(null);
  // Zoom sem arredondar: a letra mínima é medida em px de tela.
  const zoomReal = useStore((s) => (type === "raia" ? s.transform[2] : 1));
  useLayoutEffect(() => {
    const el = cabecalho.current;
    const moldura = el?.parentElement;
    if (!el || !moldura) return;
    const ajustar = () => {
      const linhas = [...el.querySelectorAll<HTMLElement>(":scope > [data-testid]")];
      // Volta ao tamanho calculado na renderização antes de medir de novo.
      for (const linha of linhas) {
        linha.style.display = "";
        linha.style.fontSize = linha.dataset.fonte ? `${linha.dataset.fonte}px` : "";
      }
      el.style.transform = "";
      // O nome tem a fonte escrita pelo TituloCanvas: só desfaz o que foi encolhido aqui.
      const nome = el.querySelector<HTMLElement>('[data-testid="nome-raia"]');
      if (nome?.dataset.encolhida) {
        if (nome.style.fontSize === nome.dataset.encolhida) nome.style.fontSize = nome.dataset.antes ?? "";
        delete nome.dataset.encolhida;
      }
      if (!distante) return;
      const minima = Math.ceil((LETRA_MINIMA_TELA / zoomReal) * 10) / 10;
      for (const linha of linhas) {
        if (parseFloat(getComputedStyle(linha).fontSize) >= minima) continue;
        linha.style.fontSize = `${minima}px`;
        if (linha.scrollWidth > el.clientWidth - 12) linha.style.display = "none";
      }
      const util = moldura.clientHeight - FOLGA_DIVISA / zoomReal;
      if (util <= 0) return;
      // Antes de sumir com a diferença contra o Atual: reduz as letras, no máximo até a mínima, e vê se tudo cabe.
      const encolherAteCaber = () => {
        const textos = [...linhas.filter((l) => l !== nome && l.style.display !== "none"), ...(nome ? [nome] : [])];
        const antes = textos.map((t) => t.style.fontSize);
        const cheias = textos.map((t) => parseFloat(getComputedStyle(t).fontSize));
        if (nome) nome.dataset.antes = nome.style.fontSize;
        for (let parte = 9; parte >= 0; parte--) {
          textos.forEach((t, i) => { t.style.fontSize = `${Math.max(minima, minima + ((cheias[i] - minima) * parte) / 10)}px`; });
          if (el.offsetHeight <= util) {
            if (nome) nome.dataset.encolhida = nome.style.fontSize;
            return true;
          }
        }
        textos.forEach((t, i) => { t.style.fontSize = antes[i]; });
        return false;
      };
      for (const id of LINHAS_DISPENSAVEIS) {
        if (el.offsetHeight <= util) return;
        const linha = linhas.find((l) => l.dataset.testid === id);
        if (!linha) continue;
        if (id === "delta-raia" && linha.style.display !== "none" && encolherAteCaber()) return;
        linha.style.display = "none";
      }
      // Sobrou só o nome e ainda passa: encolhe, mas nunca abaixo da letra mínima.
      if (el.offsetHeight <= util) return;
      const piso = nome ? minima / parseFloat(getComputedStyle(nome).fontSize) : 1;
      el.style.transform = `scale(${Math.min(1, Math.max(piso, util / el.offsetHeight))})`;
    };
    ajustar();
    const observador = new ResizeObserver(ajustar);
    observador.observe(el);
    observador.observe(moldura);
    return () => observador.disconnect();
  });

  return (
    <div
      data-lod={distante ? "distante" : "completo"}
      data-foco={foco}
      className={`relative transition-opacity ${raia ? "w-full h-full border-2 bg-blue-50/40" : `flex items-center justify-center text-center text-xs ${type === "subprocesso" && !distante && (data.fluxoRefId || previa) ? "flex-col gap-1 px-2 py-1" : ""}`}`}
      style={{
        ...(raia
          ? {
              borderColor: cor,
              borderWidth: foco === "destaque" ? 4 : 2,
              // Alças com tamanho constante na tela (~12 px) mesmo com o desenho afastado.
              ["--raia-alca" as string]: `${Math.max(12, 12 / zoom).toFixed(1)}px`,
            }
          : {
              width: circulo ? 56 : decisao ? 104 : 208,
              ...(pegaDecisao && { ["--pega-decisao"]: `${Math.max(24, pegaDecisao)}px` }),
              minHeight: circulo ? 56 : decisao ? 104 : 84,
            }),
        opacity: foco === "esmaecido" ? (raia ? 0.35 : 0.22) : 1,
      }}
    >
      {raia ? (
        <>
          {/* Seleção sempre acessível, mesmo com o cabeçalho coberto por cards.
              Não é pega de arrasto: só o cabeçalho pode levar o conteúdo. */}
          {!previa && (["top", "right", "bottom", "left"] as const).map((lado) => (
            <div
              key={lado}
              className={`raia-selecao raia-selecao-${lado} nodrag nopan`}
              data-testid={`borda-selecao-raia-${lado}`}
              onClick={() => selecionarNos([id])}
            />
          ))}
          {/* Ajuste da raia: alças grandes nos cantos e bordas com área de pega larga (CSS .raia-borda).
              Redimensionar só muda a moldura; os quadros dentro ficam onde estão (ver classificarMudancas). */}
          <NodeResizer
            isVisible={!previa && selected && !recolhida}
            minWidth={RAIA_MINIMA.largura}
            minHeight={RAIA_MINIMA.altura}
            color="#2563eb"
            handleClassName="raia-alca"
            lineClassName="raia-borda"
          />
          {/* Cabeçalho da fase (nó interno "raia"): recolher · nome · custo direto · tempo do ciclo · delta vs Atual.
              É a ÚNICA pega de arrasto da fase (dragHandle ".raia-pega"): arrastar por aqui leva os quadros.
              O corpo não captura o mouse (CSS .react-flow__node-raia) — arrastar ali move o desenho. */}
          {/* v0.7.0 — De longe: nome e valor compacto empilhados na calha esquerda (não passam por baixo dos cards). */}
          <div
            ref={cabecalho}
            lang={idioma}
            className={`raia-pega w-fit origin-top-left rounded-br bg-white/80 ${previa ? "" : "cursor-move"} ${distante ? "flex flex-col gap-0.5 px-1.5 py-1" : "flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-2 py-1.5"}`}
            style={distante ? { width: calha, maxWidth: "100%" } : { maxWidth: "100%" }}
            data-testid="cabecalho-raia"
            title={dicaFase}
            data-recolhida={recolhida ? "sim" : undefined}
          >
            <span className="flex min-w-0 max-w-full items-start gap-1.5">
              {!previa && <button
                type="button"
                className="nodrag nopan shrink-0 self-start rounded-md px-1 text-sm leading-none text-gray-500 hover:bg-gray-200 hover:text-gray-800"
                aria-label={recolhida ? `${t("raia.expandir")} ${data.label}` : `${t("raia.recolher")} ${data.label}`}
                aria-expanded={!recolhida}
                title={recolhida ? t("raia.expandir") : t("raia.recolherTitulo")}
                data-testid="recolher-fase"
                style={distante ? { fontSize: Math.max(Math.min(16, fonte * 0.8), Math.ceil(LETRA_MINIMA_TELA / zoomReal)) } : undefined}
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); alternarRecolhida(chaveRecolher); }}
              >
                {recolhida ? "▸" : "▾"}
              </button>}
              {encerrarRenomeacao ? (
                <span className="min-w-0" style={{ width: calha }}>
                  <NomeInline id={id} nome={data.label} fechar={encerrarRenomeacao} rotulo={t("raia.nomeNoDesenho")} />
                </span>
              ) : (
                <TituloCanvas nome={data.label} linhas={2} fonte={fonteRaia} fonteMinima={12} testId="nome-raia"
                  className={`select-none font-semibold leading-tight tracking-tight text-gray-800 ${distante ? "flex-1" : ""}`} />
              )}
            </span>
            {rollup && rollup.atividades > 0 && rollup.mensal <= 0 && (
              <span className="text-cartao italic text-gray-500" style={distante ? { fontSize: Math.max(13, fonte * 0.65) } : undefined} data-fonte={distante ? Math.max(13, fonte * 0.65) : undefined} data-testid="rollup-raia-sem-dados">
                {t("raia.semDados")} <span className="font-medium not-italic">{t("raia.custoDiretoCurto")}</span>
                {rollup.incompletas > 0 && <span className="ml-1 text-amber-700">⚠</span>}
              </span>
            )}
            {rollup && rollup.mensal > 0 && (
              <span
                className={`whitespace-nowrap font-semibold text-blue-700 tabular-nums ${distante ? "" : "text-sm"}`}
                data-testid="rollup-raia"
                title={`${t("raia.custoDireto")}: ${formatarBRL(rollup.mensal, "mês")}\n${t("raia.regra")}${incompletas ? `\n${incompletas}` : ""}`}
                style={distante ? { fontSize: fonteQueCabe(`${formatarBRLCanvas(rollup.mensal, "mês")}${rollup.incompletas > 0 ? " ⚠" : ""}`, calha - 12, fonte * 0.8, true) } : undefined}
                data-fonte={distante ? fonteQueCabe(`${formatarBRLCanvas(rollup.mensal, "mês")}${rollup.incompletas > 0 ? " ⚠" : ""}`, calha - 12, fonte * 0.8, true) : undefined}
              >
                {/* Bloco 1 — rótulo "custo direto" legível sem tooltip: perto, ao lado do valor; de longe, linha curta abaixo. */}
                {formatarBRLCanvas(rollup.mensal, "mês")}
                {!distante && <span className="ml-1.5 text-xs font-medium text-gray-600" data-testid="rotulo-custo-raia">{t("raia.custoDiretoCurto")}</span>}
                {rollup.incompletas > 0 && (
                  <span className="ml-1 text-amber-700" title={`${textoIncompletas}: ${t("raia.subestimado")}`}>⚠</span>
                )}
              </span>
            )}
            {distante && rollup && rollup.mensal > 0 && (
              <span
                className="-mt-0.5 whitespace-nowrap font-medium leading-none text-gray-600"
                style={{ fontSize: fonteQueCabe(t("raia.custoDiretoCurto"), calha - 12, fonte * 0.55, true) }}
                data-fonte={distante ? fonteQueCabe(t("raia.custoDiretoCurto"), calha - 12, fonte * 0.55, true) : undefined}
                data-testid="rotulo-custo-raia"
                aria-hidden
              >
                {t("raia.custoDiretoCurto")}
              </span>
            )}
            {rollup && rollup.cicloMinutos > 0 && (
              <span
                className={`whitespace-nowrap text-gray-700 tabular-nums ${distante ? "" : "text-sm"}`}
                style={distante ? { fontSize: fonteQueCabe(`${t("raia.ciclo")} ${formatarDuracao(rollup.cicloMinutos)}`, calha - 12, fonte * 0.6, true) } : undefined}
                data-fonte={distante ? fonteQueCabe(`${t("raia.ciclo")} ${formatarDuracao(rollup.cicloMinutos)}`, calha - 12, fonte * 0.6, true) : undefined}
                data-testid="ciclo-raia"
                title={t("raia.cicloDica")}
              >
                {t("raia.ciclo")} {formatarDuracao(rollup.cicloMinutos)}
              </span>
            )}
            {delta !== undefined && Math.abs(delta) >= 0.005 && (
              <span
                className={`whitespace-nowrap font-semibold tabular-nums ${distante ? "" : "text-sm"} ${delta < 0 ? "text-economia" : "text-red-700"}`}
                style={distante ? { fontSize: fonteQueCabe(`↓ ${formatarBRLCanvas(Math.abs(delta), "mês")} ${t("raia.vsAtual")}`, calha - 12, fonte * 0.6, true) } : undefined}
                data-fonte={distante ? fonteQueCabe(`↓ ${formatarBRLCanvas(Math.abs(delta), "mês")} ${t("raia.vsAtual")}`, calha - 12, fonte * 0.6, true) : undefined}
                data-testid="delta-raia"
                title={`${t("raia.diferenca")}: ${delta < 0 ? t("delta.economia") : t("delta.aumento")} ${formatarBRL(Math.abs(delta), "mês")}`}
              >
                {delta < 0 ? "↓" : "↑"} {formatarBRLCanvas(Math.abs(delta), "mês")} {t("raia.vsAtual")}
              </span>
            )}
            {!distante && recolhida && rollup && (
              <span className="whitespace-nowrap text-xs text-gray-500" data-testid="fase-recolhida-resumo">
                {rollup.atividades === 1 ? t("raia.umaOculta") : t("raia.variasOcultas", { n: rollup.atividades })}
              </span>
            )}
            {!distante && !rollup && (
              <span className="whitespace-nowrap text-xs text-gray-500" data-testid="fase-vazia">
                {recolhida || previa ? t("raia.vazia") : t("raia.vaziaArraste")}
              </span>
            )}
          </div>
        </>
      ) : (
        <>
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: "white",
              border: `${type === "subprocesso" ? 5 : type === "fim" ? 4 : 2}px ${type === "subprocesso" ? "double" : "solid"} ${cor}`,
              borderRadius: circulo ? "50%" : 8,
              ...(decisao
                ? { inset: "15%", transform: "rotate(45deg)", borderRadius: 0 }
                : {}),
            }}
          />
          {type !== "inicio" && (
            <>
              <Handle type="target" isConnectableStart={false} position={Position.Left} className={classeHandle} title={t("alca.entrada")} />
              <Handle id={HANDLE_ENTRADA_TOPO} type="target" isConnectableStart={false} position={Position.Top} className={classeHandle} title={t("alca.entradaCima")} />
            </>
          )}
          {type === "subprocesso" && !data.fluxoRefId && !previa ? (
            <div className="relative w-full space-y-1 px-2"><button className="nodrag nopan relative block w-full text-left text-xs text-blue-700"
              onClick={(e) => { e.stopPropagation(); selecionar({ etapaSelecionadaId: id }); }}
              title={t("sub.escolherNoPainel")}>
              <TituloCanvas nome={data.label} fonte={fonteTitulo} testId="titulo-subprocesso" className="font-medium leading-snug" />
              <span className="block underline">{t("sub.escolherExistente")}</span>
            </button><button className="nodrag nopan block px-2 text-left text-xs text-blue-700 underline" onClick={(e) => { e.stopPropagation(); if (cliente && fluxoId) useBlueprint.getState().atualizarCliente(cliente.id, (c) => criarFluxoDoSubprocesso(c, fluxoId, nomeCenario, id)); }} title={t("sub.criarTitulo")}>{t("sub.criarNovo")}</button></div>
          ) : type === "subprocesso" && distante ? (
            // De longe: nome + rollup do subprocesso em fonte grande.
            // Sobreposição (tamanho do nó estável); título sem prefixo "[...]" e rollup curto, tooltip completo.
            <span
              className="absolute left-0 right-0 top-0 z-[1] min-h-full rounded-lg border-2 bg-white px-2 py-1 text-left leading-[1.3]"
              style={{ borderColor: cor }}
              title={`${t("elemento.subprocesso")} ${data.label}${resumoRef ? ` · ${formatarBRL(resumoRef.totalMensal, "mês")}${incompletasRef > 0 ? ` (${t("sub.subestimado")}: ${plural(incompletasRef, t("sub.atividadeIncompleta"), t("sub.atividadesIncompletas"))})` : ""}` : ` · ${t("sub.semFluxo")}`}`}
            >
              <TituloCanvas nome={data.label} testId="titulo-subprocesso" fonte={fonteTitulo} className="font-semibold leading-[1.3] tracking-tight" />
              {resumoRef && (
                <span className="block whitespace-nowrap font-medium text-gray-600 tabular-nums" style={{ fontSize: fonteValorDistante(fonteTitulo) }} data-testid="rollup-subprocesso">
                  {formatarBRLCanvas(resumoRef.totalMensal)}
                  <span className="font-normal text-gray-500" style={{ fontSize: Math.round(fonteValorDistante(fonteTitulo) * 0.6) }}>{t("unidade.porMes")}</span>
                  {incompletasRef > 0 ? " *" : ""}
                </span>
              )}
            </span>
          ) : (
            <>
              {type === "subprocesso" ? (
                <TituloCanvas nome={data.label} testId="titulo-subprocesso" fonte={fonteTitulo} className="relative w-full font-medium leading-snug text-gray-800" />
              ) : (
                // Reteste de 23/12: dentro do círculo/losango o texto ficava minúsculo ou cortado ("Carga na…").
                // Como no BPMN, o nome fica fora da forma: embaixo do círculo e em cima do losango,
                // em fonte de leitura normal e até 2 linhas. A forma não muda de tamanho, então as ligações não se mexem.
                <TituloCanvas
                  nome={data.label}
                  linhas={2}
                  fonte={fonteRotuloElemento(zoom)}
                  fonteMinima={11}
                  testId="titulo-elemento"
                  className={`pointer-events-none absolute left-1/2 w-[140px] -translate-x-1/2 text-center font-medium leading-snug text-gray-700 ${circulo ? "top-full mt-1.5" : "bottom-full mb-1"}`}
                />
              )}
              {type === "subprocesso" && (
                <button
                  className="nodrag nopan relative text-blue-700"
                  onClick={(e) => {
                    e.stopPropagation();
                    abrir();
                  }}
                  disabled={!podeAbrir}
                  aria-label={`${t("sub.abrirAria")} ${data.label}`}
                  title={podeAbrir ? t("sub.abrirFluxo", { nome: ref?.nome ?? "" }) : t("sub.escolhaValido")}
                >
                  <span className="block text-micro">{t("elemento.subprocesso")} · {ref?.nome}</span>
                  {t("sub.abrir")}
                  {resumoRef && (
                    <small className="block font-normal text-gray-500 tabular-nums" data-testid="rollup-subprocesso">
                      {formatarBRLCanvas(resumoRef.totalMensal)}
                      {t("unidade.porMes")} · {formatarDuracao(resumoRef.cicloMinutos)}
                      {incompletasRef > 0 && (
                        <span className="ml-0.5" aria-label={`${plural(incompletasRef, t("sub.atividadeIncompleta"), t("sub.atividadesIncompletas"))} ${t("sub.noSubprocesso")}`} title={t("sub.subestimadoTitulo")}>*</span>
                      )}
                    </small>
                  )}
                </button>
              )}
            </>
          )}
          {type !== "fim" && (
            <>
              <Handle type="source" position={Position.Right} className={classeHandle} title={decisao ? t("alca.saidaDireita") : t("alca.saida")} />
              <Handle id={decisao ? HANDLE_DECISAO_NAO : HANDLE_SAIDA_BAIXO} type="source" position={Position.Bottom} className={classeHandle} title={decisao ? t("alca.saidaBaixoLigar") : t("alca.saidaBaixo")} />
            </>
          )}
        </>
      )}
    </div>
  );
}

export default memo(NoElemento, (a, b) => a.id === b.id && a.data === b.data && a.type === b.type && a.selected === b.selected);
