"use client";
import { criarCacheCustosCanvas } from "@/lib/custosCanvas";
import { estadoDoProposto } from "@/lib/estadoProposto";
import { erroReferencia } from "@/lib/subprocessos";

import { passagensEntreCargos, passagensPorAresta } from "@/lib/handoffs";

import { arestaVisual, COR_ARESTA_DESTAQUE } from "./ArestaVisual";
import AvisoNovasNoAtual from "./AvisoNovasNoAtual";
import ListaCelular from "./ListaCelular";
import CompartilharFluxo from "./CompartilharFluxo";
import { useCelular } from "./useCelular";
import AnunciosCanvas from "./AnunciosCanvas";
import { duracaoAnimacao } from "@/lib/movimento";
import EstadoVazio from "./EstadoVazio";
import { T, useI18n } from "./IdiomaProvider";
import TextoRico from "./TextoRico";
import type { Traduzir } from "@/lib/i18n";

import { memo, type ComponentProps, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import ReactFlow, {
  ReactFlowProvider,
  useStore,
  useStoreApi,
  useReactFlow,
  Background,
  ConnectionLineType,
  Panel,
  type Edge,
  type ReactFlowInstance,
} from "reactflow";
import "reactflow/dist/style.css";
import { useBlueprint, useClienteAtual, useFluxoAtual } from "@/lib/store";
import { criarElemento, INFO_ELEMENTO, nomeadorDeConexoes, tamanhoNo, tipoDoNo, validarLigacao } from "@/lib/elementos";
import { cliqueParaConectar } from "@/lib/conectar";
import { checarFluxo } from "@/lib/checarFluxo";
import { novasSoNoAtual } from "@/lib/novasNoAtual";
import { useAtalhosEdicao } from "./useAtalhosEdicao";
import BarraStatus from "./BarraStatus";
import { limparNomeExemplo } from "@/lib/migracao";
import { nomeExibicaoFluxo } from "@/lib/nomeExibicaoFluxo";
import PaletaComandos from "./PaletaComandos";
import { useExcluirProposto } from "./useExcluirProposto";
import { classificarAtividades, marcasNoDesenho } from "@/lib/coloracao";
import { ZOOM_MINIMO } from "@/lib/lod";
import { duploCliqueAbreEdicao, duploCliqueNoPainel } from "@/lib/duploClique";
import { ehCelular, usePreferencias } from "@/lib/preferencias";
import { criarSeletorCalculos, dadosConsolidado, deltasAtividades, type DeltaAtividade } from "@/lib/consolidado";
import { adicionarElementoNaSequencia } from "@/lib/proximaAtividade";
import { posicaoLivre, tamanhoNovo } from "@/lib/posicaoNova";
import { ajusteParaVisivel } from "@/lib/areaSegura";
import { destaqueAresta } from "@/lib/conexoes";
import { rollupFases } from "@/lib/fases";
import { chaveFase, useFasesRecolhidas } from "@/lib/fasesRecolhidas";
import { atribuirRaias, posicaoRaiaRapida } from "@/lib/raias";
import { ehCampoDeTexto } from "@/lib/historico";
import type { TipoNo } from "@/lib/tipos";
import type { EtapaNode } from "@/lib/tipos";
import { ContextoCanvas, criarRenomeacao, useTetoTitulo, type ValorCanvas } from "./ContextoCanvas";
import { DicaNavegacao, Ferramentas, LegendaPontos, Paleta } from "./FerramentasCanvas";
import { edgeTypes, nodeTypes } from "./nosCanvas";
import ConsolidadoFluxo from "./ConsolidadoFluxo";
import dynamic from "next/dynamic";

import PainelConexao from "./PainelConexao";
import DesenhoFase from "./DesenhoFase";
import { ENQUADRAR, useNavegacaoCanvas } from "./useNavegacaoCanvas";
import { useMudancasCanvas } from "./useMudancasCanvas";
import { ControlesCanvas } from "./ControlesCanvas";
export { MINIMAPA_MIN_NOS, MINIMAPA_MAX_NOS, corMinimapa } from "./ControlesCanvas";

function Carregando() {
  return <span role="status" className="p-2 text-sm text-gray-500"><T k="comum.carregando" /></span>;
}

const InvestimentoUnico = dynamic(() => import("./InvestimentoUnico"), { loading: Carregando });
const Comparativo = dynamic(() => import("./Comparativo"), { loading: Carregando });
// Ao escolher um modelo, antecipa a tabela para permitir a inspeção
// imediata das atividades e dos subprocessos assim que a cópia abrir.
const TabelaFluxo = dynamic(async () => {
  const { default: Tabela } = await import("./TabelaFluxo");
  return function TabelaSobDemanda(props: ComponentProps<typeof Tabela> | { preparar: true }) {
    return "preparar" in props ? null : <Tabela {...props} />;
  };
}, { loading: () => null });
const PainelEtapa = dynamic(() => import("./PainelEtapa"), { loading: Carregando });
const PainelFluxo = dynamic(() => import("./PainelFluxo"), { loading: Carregando });

/** O React Flow 11 traz instruções para leitor de tela só em inglês e sem opção de tradução. */
function traduzirAcessibilidade(area: HTMLElement | null, t: Traduzir) {
  const escrever = (seletor: string, texto: string) => {
    const el = area?.querySelector(seletor);
    if (el) el.textContent = texto;
  };
  escrever('[id^="react-flow__node-desc"]', t("canvas.ajudaNo"));
  escrever('[id^="react-flow__edge-desc"]', t("canvas.ajudaAresta"));
  // O aviso de movimento do React Flow é em inglês; quem anuncia é o AnunciosCanvas.
  const aviso = area?.querySelector('[id^="react-flow__aria-live"]');
  aviso?.setAttribute("aria-live", "off");
  aviso?.setAttribute("aria-hidden", "true");
  area?.querySelector(".react-flow__attribution a")?.setAttribute("aria-label", t("canvas.creditos"));
}

/** O React Flow 11 usa esse valor também para afastar a pega da área de captura do handle do card. */
const RAIO_ATUALIZADOR_ARESTA = 25;

export default function WorkflowCanvas({ pedidoAnalise }: { pedidoAnalise: number }) {
  const { t } = useI18n();
  const celular = useCelular();
  const cliente = useClienteAtual();
  const fluxo = useFluxoAtual();
  const visao = useBlueprint(s => s.visao);
  const selecionar = useBlueprint(s => s.selecionar);
  const [mapa, setMapa] = useState(false);
  return (
    <ReactFlowProvider>
      <div className="flex h-full flex-col">
        <AnunciosCanvas />
        {celular && cliente && fluxo && (
          <div className="flex shrink-0 items-center gap-1 border-b bg-white px-3 py-1 text-sm">
            {(["lista", "mapa"] as const).map(nome => (
              <button key={nome} aria-pressed={visao === "desenho" && mapa === (nome === "mapa")}
                className="min-h-11 rounded-lg px-4 font-medium text-gray-600 aria-pressed:bg-blue-50 aria-pressed:text-blue-800"
                onClick={() => {
                  setMapa(nome === "mapa");
                  selecionar({ visao: "desenho", etapaSelecionadaId: null });
                }}>{nome === "mapa" ? t("canvas.mapa") : t("canvas.lista")}</button>
            ))}
            <div className="ml-auto">
              <CompartilharFluxo cliente={cliente} fluxo={fluxo} classeBotao="flex min-h-11 items-center gap-2 rounded-lg bg-blue-700 px-3 font-medium text-white" />
            </div>
          </div>
        )}
        <div className="min-h-0 flex-1">
          <Canvas pedidoAnalise={pedidoAnalise} lista={celular && !mapa} />
        </div>
      </div>
    </ReactFlowProvider>
  );
}

const ConsolidadoFluxoCanvas = memo(function ConsolidadoFluxoCanvas({
  clienteId, fluxoId, ...props
}: ComponentProps<typeof ConsolidadoFluxo> & { clienteId: string; fluxoId: string }) {
  const selecionar = useBlueprint((s) => s.selecionar);
  const definirCriarProposto = usePreferencias((s) => s.abrirCriarProposto);
  const atualizarFluxo = useBlueprint((s) => s.atualizarFluxo);
  const atualizarCliente = useBlueprint((s) => s.atualizarCliente);
  return (
    <ConsolidadoFluxo
      {...props}
      onCriarProposto={props.outro ? undefined : () => definirCriarProposto(true)}
      onCustoHoraCargo={(cargoId, custoHora) => atualizarCliente(clienteId, (c) => ({
        ...c,
        cargos: c.cargos.map((k) => (k.id === cargoId ? { ...k, custoHora } : k)),
      }))}
      onPremissas={(texto) => atualizarFluxo(clienteId, fluxoId, (f) => ({ ...f, premissas: texto }))}
      onPreencherEmLote={() => selecionar({ visao: "tabela" })}
    />
  );
});

function Canvas({ pedidoAnalise, lista }: { pedidoAnalise: number; lista: boolean }) {
  const { t, idioma } = useI18n();
  const { screenToFlowPosition, getViewport, setViewport } = useReactFlow();
  const lojaFluxo = useStoreApi();
  const raioConexao = useStore((s) => Math.min(64, Math.round(28 / s.transform[2])));
  const [arestaId, setArestaId] = useState<string | null>(null);
  const [modoConectar, setModoConectar] = useState<{ origemId: string | null } | null>(null);
  const conectando = modoConectar !== null;
  const campoRotulo = useRef<HTMLInputElement>(null);
  /** Ferramenta "Desenhar fase": clique–arrasta no desenho cria a fase (nó raia) no retângulo desenhado. */
  const [desenhandoRaia, setDesenhandoRaia] = useState(false);
  useEffect(() => {
    if (!desenhandoRaia) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setDesenhandoRaia(false);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [desenhandoRaia]);
  const cliente = useClienteAtual();
  const fluxo = useFluxoAtual();
  const nomeCenario = useBlueprint((s) => s.cenario);
  const etapaSelecionadaId = useBlueprint((s) => s.etapaSelecionadaId);
  const selecionar = useBlueprint((s) => s.selecionar);
  const atualizarCenario = useBlueprint((s) => s.atualizarCenarioAberto);
  const onConnect = useBlueprint((s) => s.conectarNoCenarioAberto);
  const excluirProposto = useExcluirProposto(cliente, fluxo);
  const painel = usePreferencias((s) => s.painel);
  const modelosAbertos = usePreferencias((s) => s.modelosAbertos);
  const definirLayout = usePreferencias((s) => s.definir);
  const lenteCargoId = usePreferencias((s) => s.lenteCargoId);
  const editar = usePreferencias((s) => s.editar);
  useEffect(() => {
    if (pedidoAnalise === 0) return;
    setArestaId(null);
    editar(null);
  }, [pedidoAnalise, editar]);
  const [renomeacao] = useState(criarRenomeacao);
  const renomear = renomeacao.getState().definir;
  const editandoId = usePreferencias((s) => s.editandoId);
  const voltarPara = usePreferencias((s) => s.voltarPara);
  const definirVoltar = usePreferencias((s) => s.definirVoltar);
  /** Último clique numa atividade com o painel fechado: o 2º clique de um duplo clique pode cair no painel que acabou de abrir. */
  const ultimoClique = useRef<{ id: string; t: number; x: number; y: number } | null>(null);
  /** Tipo do último ponteiro no desenho (mouse, pen ou touch): duplo toque não abre a edição rápida. */
  const ultimoPonteiro = useRef<string | null>(null);
  /** Último toque (touch) numa atividade com a folha fechada: o 2º toque rápido não pode acionar a folha que abriu por cima. */
  const ultimoToque = useRef<{ id: string; t: number } | null>(null);
  const engolirClique = useRef(false);

  const visao = useBlueprint((s) => s.visao);
  const cenario =
    nomeCenario === "proposto" && fluxo?.proposto
      ? fluxo.proposto
      : fluxo?.atual;
  const aberto = fluxo?.proposto ? nomeCenario : "atual";
  const origemMarcada = modoConectar?.origemId;
  const origemConexao = origemMarcada && cenario?.nodes.some((n) => n.id === origemMarcada) ? origemMarcada : null;
  const { areaDesenho, painelLateral, setMontagem, enquadrar, espaco, centralizar, continua } = useNavegacaoCanvas(fluxo, cenario, arestaId);
  const { nosCanvas, nosOriginais, recolhidas, arestaEmAtualizacao, onNodesChange, onEdgesChange, aoAtualizarAresta } =
    useMudancasCanvas(cenario, fluxo, aberto, conectando, origemConexao);
  /** Seleciona o elemento e centraliza o desenho nele (pendências da barra de status e achados do diagnóstico). */
  const irParaElemento = useCallback((id: string) => {
    const alvo = nosOriginais.current.find((n) => n.id === id);
    if (!alvo) return;
    selecionar({ etapaSelecionadaId: alvo.id });
    centralizar({ id });
  }, [selecionar, centralizar, nosOriginais]);

  const cancelarConexao = useCallback(() => setModoConectar(null), []);
  const alternarConexao = useCallback(() => {
    if (conectando) {
      cancelarConexao();
      return;
    }
    setDesenhandoRaia(false);
    ultimoClique.current = null;
    ultimoToque.current = null;
    arestaEmAtualizacao.current = null;
    lojaFluxo.setState({ connectionClickStartHandle: null });
    if (editandoId) selecionar({ etapaSelecionadaId: null });
    editar(null);
    setModoConectar({ origemId: null });
  }, [arestaEmAtualizacao, cancelarConexao, conectando, editandoId, editar, lojaFluxo, selecionar]);
  useEffect(() => {
    cancelarConexao();
    arestaEmAtualizacao.current = null;
  }, [arestaEmAtualizacao, cancelarConexao, cliente?.id, fluxo?.id, aberto, visao]);
  useAtalhosEdicao(cliente && fluxo ? cliente.id : null, atualizarCenario, { conectando, alternarConexao, cancelarConexao });
  /** A7 — com poucos nós o minimapa não ajuda: fica oculto. */
  const nosNoMapa = cenario ? cenario.nodes.filter((n) => tipoDoNo(n) !== "raia").length : 0;

  // Edição rápida fecha ao trocar de fluxo, cenário ou visão.
  useEffect(() => { editar(null); renomear(null); }, [editar, fluxo?.id, aberto, visao, renomear]);

  const custosDoCenario = useMemo(() => criarCacheCustosCanvas({ cargos: cliente?.cargos ?? [], sistemas: cliente?.sistemas ?? [] }), [cliente?.cargos, cliente?.sistemas]);
  const [selecionarCalculos] = useState(criarSeletorCalculos);
  const clienteCalculos = selecionarCalculos(cliente);
  const fluxoId = fluxo?.id;
  const calculos = useMemo(() => {
    void idioma; // Os avisos saem no idioma ativo: a troca refaz a lista.
    const cliente = clienteCalculos;
    const fluxo = cliente?.fluxos.find((f) => f.id === fluxoId);
    if (!cliente || !fluxo) return null;
    const proposto = aberto === "proposto" ? fluxo.proposto : null;
    const cenario = proposto ?? fluxo.atual;
    const outro = fluxo.proposto
      ? proposto ? { cenario: fluxo.atual, nome: "atual" as const } : { cenario: fluxo.proposto, nome: "proposto" as const }
      : null;
    const rollupRaias = rollupFases(cenario, cliente);
    const deltaRaias = new Map<string, number>();
    if (proposto) {
      const base = rollupFases(fluxo.atual, cliente);
      const fases = new Set(fluxo.atual.nodes.filter((n) => tipoDoNo(n) === "raia").map((n) => n.id));
      for (const n of proposto.nodes) {
        if (tipoDoNo(n) === "raia" && fases.has(n.id))
          deltaRaias.set(n.id, (rollupRaias.get(n.id)?.mensal ?? 0) - (base.get(n.id)?.mensal ?? 0));
      }
    }
    const deltaEtapas = proposto ? deltasAtividades(fluxo.atual, fluxo.proposto!, cliente) : new Map<string, DeltaAtividade>();
    const classes = classificarAtividades(fluxo, aberto, cliente, proposto ? deltaEtapas : undefined);
    const passagens = passagensEntreCargos(cenario, cliente.cargos);
    return {
      cenario, outro,
      dados: dadosConsolidado(cenario, cliente, outro, rollupRaias, passagens),
      handoffs: passagensPorAresta(cenario, cliente.cargos, passagens),
      problemas: [
        ...checarFluxo(cenario, cliente),
        ...(proposto ? [] : novasSoNoAtual(fluxo).map((n) => ({
          gravidade: "atencao" as const,
          texto: t("canvas.novaNoAtual", { nome: n.data.label }),
          elementoId: n.id,
        }))),
      ],
      cards: { clienteCalculos: cliente, custos: custosDoCenario(cenario), classes, rollupRaias, deltaRaias, deltaEtapas },
    };
  }, [clienteCalculos, fluxoId, aberto, custosDoCenario, idioma, t]);
  const tetoTitulo = useTetoTitulo(calculos?.cenario);
  const valorCanvas = useMemo<ValorCanvas>(() => ({
    tetoTitulo, lenteCargoId, renomeacao,
    ...(calculos?.cards ?? { custos: new Map(), classes: new Map(), rollupRaias: new Map(), deltaRaias: new Map(), deltaEtapas: new Map() }),
  }), [calculos, lenteCargoId, renomeacao, tetoTitulo]);
  const handoffsVisuais = calculos?.handoffs;
  const marcasPontos = useMemo(
    () => marcasNoDesenho(valorCanvas.classes, !!calculos?.cenario.nodes.some((n) => n.data.sugestaoAplicada)),
    [valorCanvas.classes, calculos],
  );

  // Instruções do React Flow: escritas ao abrir o desenho (aoIniciar) e de novo a cada troca de idioma.
  useEffect(() => { traduzirAcessibilidade(areaDesenho.current, t); }, [areaDesenho, t]);
  const arestasCanvas = useMemo(() => {
    void idioma;
    if (!cenario) return [];
    const nomear = nomeadorDeConexoes(cenario.nodes);
    return cenario.edges.map((e) => ({ ...arestaVisual(e, destaqueAresta(e, arestaId, etapaSelecionadaId), handoffsVisuais?.get(e.id)), ariaLabel: nomear(e) })) as unknown as Edge[];
  }, [cenario, arestaId, etapaSelecionadaId, handoffsVisuais, idioma]);
  // "Checar fluxo": avisos de sempre + checagens de estrutura (calculado uma vez por mudança, nunca por render).
  const problemasMemo = calculos?.problemas ?? [];
  if (!cliente || !fluxo || !cenario || !calculos) {
    if (cliente && cliente.fluxos.length === 0) return <EstadoVazio tipo="sem-fluxo" />;
    return <div className="p-8 text-gray-500">{t("canvas.selecioneFluxo")}</div>;
  }

  /**
   * Bloco 2 — Elemento novo nasce numa área livre DENTRO da fase (a do nó selecionado, a do centro da tela
   * ou a primeira), sem cobrir outros quadros. Ao soltar (`alvo`), vai para o lugar livre mais perto do ponto.
   * Fase cheia: o card vai à direita e a fase alarga (style.width — o mesmo campo do redimensionar).
   */
  const adicionar = (tipo: TipoNo, alvo: { x: number; y: number } | null = null) => {
    if (conectando) return;
    const caixa = areaDesenho.current?.getBoundingClientRect();
    const centroTela = caixa
      ? screenToFlowPosition({ x: caixa.left + caixa.width / 2, y: caixa.top + caixa.height / 2 })
      : null;
    let novo: EtapaNode | undefined;
    atualizarCenario((c) => {
      const atividadeSelecionada = c.nodes.find((n) => n.id === etapaSelecionadaId && tipoDoNo(n) === "etapa");
      if (tipo === "etapa" || (tipo === "decisao" && (!alvo || atividadeSelecionada))) {
        const r = adicionarElementoNaSequencia(c, tipo, etapaSelecionadaId, alvo, recolhidas);
        novo = r.cenario.nodes.find((n) => n.id === r.novoId);
        return r.cenario;
      }
      const r = tipo === "raia" ? { posicao: alvo ?? posicaoRaiaRapida(c), faseId: null, novaLarguraFase: undefined } :
        posicaoLivre(c, tipo, { alvo, selecionadoId: etapaSelecionadaId, centroTela, ocultas: recolhidas });
      novo = criarElemento(tipo, r.posicao, c);
      return atribuirRaias({
        ...c,
        nodes: [
          ...c.nodes.map((n) => n.id === r.faseId && r.novaLarguraFase
            ? { ...n, selected: false, style: { ...(n.style as object), width: r.novaLarguraFase } }
            : n.selected ? { ...n, selected: false } : n),
          { ...novo, selected: true },
        ],
      });
    });
    if (!novo) return;
    const { id, position: posicao, raiaId } = novo;
    if (typeof raiaId === "string" && recolhidas.has(raiaId)) {
      useFasesRecolhidas.getState().alternar(chaveFase(fluxo.id, raiaId));
    }
    setArestaId(null);
    selecionar({ etapaSelecionadaId: id });
    // UX-01: se o novo elemento caiu sob a paleta/legenda/minimapa ou fora da tela, o desenho anda o mínimo para ele aparecer.
    const tamanho = tamanhoNovo(tipo);
    // Os painéis (ex.: a lista "Checar fluxo") mudam de tamanho logo após criar: mede em dois momentos (a 2ª é idempotente).
    const garantir = () => {
      const quadro = areaDesenho.current?.getBoundingClientRect();
      if (!quadro || tipo === "raia") return;
      // No celular a folha cobre a parte de baixo do desenho: só conta o que está acima dela.
      const folha = ehCelular() ? painelLateral.current?.getBoundingClientRect().top : undefined;
      const area = { left: quadro.left, top: quadro.top, right: quadro.right, bottom: Math.min(quadro.bottom, folha ?? quadro.bottom) };
      const vp = getViewport();
      const left = area.left + vp.x + posicao.x * vp.zoom, top = area.top + vp.y + posicao.y * vp.zoom;
      const no = { left, top, right: left + tamanho.largura * vp.zoom, bottom: top + tamanho.altura * vp.zoom };
      const paineis = [...(areaDesenho.current?.querySelectorAll(".react-flow__panel, [data-testid=estado-proposto-badge], [data-testid=barra-status]") ?? [])]
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0);
      const aj = ajusteParaVisivel(no, area, paineis);
      if (aj) setViewport({ x: vp.x + aj.dx, y: vp.y + aj.dy, zoom: vp.zoom }, { duration: duracaoAnimacao(200) });
    };
    setTimeout(garantir, 120);
    setTimeout(garantir, 600);
  };
  /** Paleta: Raia com desenho no canvas vira a ferramenta "Desenhar raia"; com canvas vazio, raia rápida. */
  const aoEscolherNaPaleta = (tipo: TipoNo) => {
    if (conectando) return;
    if (tipo === "raia" && cenario.nodes.length > 0) {
      setDesenhandoRaia((v) => !v);
      return;
    }
    setDesenhandoRaia(false);
    adicionar(tipo);
  };
  /** Seleção vinda da tabela: marca o nó como selecionado (fica selecionado ao voltar ao desenho). */
  const selecionarDaTabela = (id: string) => {
    atualizarCenario((c) => ({
      ...c,
      nodes: c.nodes.map((n) => (!!n.selected === (n.id === id) ? n : { ...n, selected: n.id === id })),
    }), { historico: false });
    setArestaId(null);
    selecionar({ etapaSelecionadaId: id });
  };
  const abrirConexao = (id: string) => {
    setArestaId(id);
    editar(null);
    selecionar({ etapaSelecionadaId: null });
  };
  const fecharPainel = () => {
    definirLayout({ painel: false });
    setArestaId(null);
    editar(null);
    if (cenario.nodes.some((n) => n.selected))
      atualizarCenario(
        (c) => ({ ...c, nodes: c.nodes.map((n) => (n.selected ? { ...n, selected: false } : n)) }),
        { historico: false },
      );
    selecionar({ etapaSelecionadaId: null });
    // O botão "Fechar painel" sai da tela junto: o foco fica no desenho.
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) areaDesenho.current?.focus({ preventScroll: true });
    });
  };
  const conectarNo = (id: string) => {
    const passo = cliqueParaConectar(cenario, origemConexao, id);
    if (passo.conexao) onConnect(passo.conexao);
    setModoConectar({ origemId: passo.origemId });
  };
  const avisos = problemasMemo;
  const aresta = cenario.edges.find((e) => e.id === arestaId);

  const selecionada =
    cenario.nodes.find((n) => n.id === etapaSelecionadaId) ?? null;
  /** Ao abrir o desenho com uma atividade selecionada (ex.: vinda da tabela), centraliza nela. */
  const aoIniciar = (inst: ReactFlowInstance) => {
    setMontagem((m) => m + 1);
    traduzirAcessibilidade(areaDesenho.current, t);
    if (!selecionada) return;
    const { largura, altura } = tamanhoNo(selecionada);
    inst.setCenter(selecionada.position.x + largura / 2, selecionada.position.y + altura / 2, { zoom: 1 });
  };
  // Seleção abre o painel sob demanda; durante a edição rápida no card ele fica fechado
  // (a não ser que o painel esteja fixado pelo botão).
  const asideAberto = !!(painel || aresta || (selecionada && editandoId !== selecionada.id));

  // UX-29: Ctrl/Cmd + K. Só navega: ir a uma atividade ou abrir uma tela.
  const paleta = (
    <PaletaComandos
      cliente={cliente}
      cenario={cenario}
      visao={visao}
      temProposto={!!fluxo.proposto}
      onAtividade={(id) => {
        selecionarDaTabela(id); // marca o card como selecionado (sem entrar no histórico de desfazer)
        if (visao === "desenho") irParaElemento(id);
        else selecionar({ visao: "desenho", etapaSelecionadaId: id });
      }}
      onComando={(c) => {
        if (c === "atual" || c === "proposto") selecionar({ cenario: c, visao: "desenho", etapaSelecionadaId: null });
        else selecionar({ visao: c, etapaSelecionadaId: null });
      }}
    />
  );

  if (visao === "comparativo")
    return (
      <div className="h-full overflow-auto p-6 max-sm:p-3">
        <AvisoNovasNoAtual cliente={cliente} fluxo={fluxo} />
        <InvestimentoUnico cliente={cliente} fluxo={fluxo} />
        <Comparativo fluxo={fluxo} cliente={cliente} />
        {paleta}
      </div>
    );

  return (
    <div className="relative flex h-full min-h-0">
      {paleta}
      {modelosAbertos && visao !== "tabela" && <TabelaFluxo preparar />}
      {visao === "tabela" ? (
        <div className="flex-1 min-w-0">
          <TabelaFluxo
            fluxo={fluxo}
            aberto={aberto}
            cliente={cliente}
            selecionadaId={etapaSelecionadaId}
            onSelecionar={selecionarDaTabela}
            onAbrirSubprocesso={(alvoId) => {
              definirVoltar({ fluxoId: fluxo.id, nome: fluxo.nome, alvoId });
              selecionar({ fluxoId: alvoId, cenario: "atual", visao: "tabela", etapaSelecionadaId: null });
            }}
            voltar={
              voltarPara && voltarPara.alvoId === fluxo.id && cliente.fluxos.some((f) => f.id === voltarPara.fluxoId)
                ? {
                    nome: voltarPara.nome,
                    onVoltar: () => {
                      definirVoltar(null);
                      selecionar({ fluxoId: voltarPara.fluxoId, visao: "tabela", etapaSelecionadaId: null });
                    },
                  }
                : null
            }
          />
        </div>
      ) : lista ? (
        <ListaCelular cliente={cliente} fluxo={fluxo} aberto={aberto} selecionar={selecionarDaTabela} />
      ) : (
        <div className="flex min-w-0 flex-1 flex-col">
        <div
          ref={areaDesenho}
          className={`area-desenho relative min-h-0 flex-1 ${espaco ? "modo-mover" : ""} ${conectando ? "modo-conectar" : ""} ${aberto === "proposto" && estadoDoProposto(fluxo) === "rascunho" ? "bg-amber-50/40" : ""}`}
          tabIndex={-1}
          data-testid="area-desenho"
          onPointerDownCapture={(e) => {
            const alvo = e.target as Element;
            if (!alvo.closest("input, textarea, select, button, a, .react-flow__node, [contenteditable]")) {
              e.currentTarget.focus({ preventScroll: true });
            }
            ultimoPonteiro.current = e.pointerType;
          }}
          onClickCapture={(e) => {
            if (!conectando) return;
            const no = (e.target as Element).closest<HTMLElement>(".react-flow__node");
            if (!no?.dataset.id) return;
            e.preventDefault();
            e.stopPropagation();
            if (e.detail <= 1 || no.dataset.id === origemConexao) conectarNo(no.dataset.id);
          }}
          onKeyDownCapture={(e) => {
            if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "a" &&
                !ehCampoDeTexto(e.target as Element)) {
              e.preventDefault();
              e.stopPropagation();
              atualizarCenario((c) => c.nodes.every((n) => n.selected) ? c : ({
                ...c, nodes: c.nodes.map((n) => n.selected ? n : { ...n, selected: true }),
              }), { historico: false });
              return;
            }
            if (!conectando || e.key !== "Enter") return;
            const no = (e.target as Element).closest<HTMLElement>(".react-flow__node");
            if (!no?.dataset.id) return;
            e.preventDefault();
            e.stopPropagation();
            if (!e.repeat) conectarNo(no.dataset.id);
          }}
          // Auditoria N7: Enter num card focado pelo teclado seleciona a atividade e abre o painel (antes só o mouse fazia isso).
          onKeyDown={(e) => {
            const alvo = e.target as HTMLElement;
            if (e.key === "Enter" && !conectando) {
              const ligacao = alvo.closest(".react-flow__edge");
              const id = ligacao?.getAttribute("data-id") ?? ligacao?.getAttribute("data-testid")?.replace(/^rf__edge-/, "");
              if (id && cenario.edges.some((a) => a.id === id)) {
                e.preventDefault();
                abrirConexao(id);
                requestAnimationFrame(() => {
                  const campo = campoRotulo.current;
                  const detalhes = campo?.closest("details");
                  if (detalhes) detalhes.open = true;
                  campo?.focus();
                });
                return;
              }
            }
            if (e.key !== "Enter" || !alvo.classList?.contains("react-flow__node")) return;
            const id = alvo.getAttribute("data-id");
            if (id) selecionar({ etapaSelecionadaId: id });
          }}
        >
          {cenario.nodes.length === 0 && (
            <div data-testid="canvas-vazio" className="pointer-events-none absolute inset-x-0 top-24 z-10 mx-auto max-w-sm rounded-lg border border-dashed border-gray-300 bg-white/90 px-4 py-3 text-center text-sm text-gray-600">
              <p className="font-medium text-gray-800">{t("canvas.vazioTitulo")}</p>
              <p className="mt-1"><TextoRico texto={t("canvas.vazioTexto")} /></p>
            </div>
          )}
          <ContextoCanvas.Provider value={valorCanvas}>
            {/* UX-17: a paleta vem antes do desenho na ordem do Tab (topo → paleta → desenho → painel).
                Fica fora do <ReactFlow> só por isso; as classes dão a mesma posição e camada de um Panel. */}
            <div className="react-flow__panel top left">
              <Paleta onAdicionar={aoEscolherNaPaleta} ativo={desenhandoRaia ? "raia" : null} bloqueada={conectando} />
            </div>
            <ReactFlow
              key={`${fluxo.id}-${aberto}`}
              // Raia sempre no fundo (também nas importadas) e sem "subir" ao ser selecionada:
              // assim os quadros dentro continuam clicáveis com a raia selecionada.
              // Raia só se arrasta pelo cabeçalho (.raia-pega); o corpo não captura o mouse (globals.css).
              nodes={nosCanvas}
              elevateNodesOnSelect={false}
              onlyRenderVisibleElements={cenario.nodes.length > 80}
              autoPanOnConnect
              edges={arestasCanvas}
              // Bloco 2 — Ligar: a linha em criação segue o mesmo traçado das conexões e "gruda" no ponto mais perto.
              connectionLineType={ConnectionLineType.SmoothStep}
              connectionLineStyle={{ stroke: COR_ARESTA_DESTAQUE, strokeWidth: 2, strokeDasharray: "5 4" }}
              connectionRadius={raioConexao}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={conectando ? undefined : onConnect}
              connectOnClick={!conectando}
              elementsSelectable={!conectando}
              isValidConnection={(conexao) => !!validarLigacao(cenario, conexao, arestaEmAtualizacao.current ?? undefined)}
              onEdgeUpdate={conectando ? undefined : aoAtualizarAresta}
              onEdgeUpdateStart={(_, e) => { arestaEmAtualizacao.current = e.id; }}
              onEdgeUpdateEnd={() => { arestaEmAtualizacao.current = null; }}
              reconnectRadius={RAIO_ATUALIZADOR_ARESTA}
              onInit={aoIniciar}
              // Excluir pelo teclado remove o card focado: o foco fica no desenho, não se perde no <body>.
              onNodesDelete={() => requestAnimationFrame(() => {
                if (document.activeElement === document.body) areaDesenho.current?.focus({ preventScroll: true });
              })}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = conectando ? "none" : "move";
              }}
              onDrop={(e) => {
                e.preventDefault();
                const tipo = e.dataTransfer.getData(
                  "application/blueprint",
                ) as TipoNo;
                if (tipo in INFO_ELEMENTO)
                  adicionar(
                    tipo,
                    screenToFlowPosition({ x: e.clientX, y: e.clientY }),
                  );
              }}
              onEdgeClick={(_, e) => { if (!conectando) abrirConexao(e.id); }}
              onNodeClick={(e, node) => {
                if (conectando) return;
                const atividadeSemPainel = !asideAberto && tipoDoNo(node as unknown as EtapaNode) === "etapa";
                const toque = !duploCliqueAbreEdicao(ultimoPonteiro.current);
                ultimoClique.current = atividadeSemPainel && !toque ? { id: node.id, t: performance.now(), x: e.clientX, y: e.clientY } : null;
                ultimoToque.current = atividadeSemPainel && toque ? { id: node.id, t: performance.now() } : null;
                if (editandoId && editandoId !== node.id) editar(null);
                selecionar({ etapaSelecionadaId: node.id });
              }}
              onNodeDoubleClick={(evento, node) => {
                if (conectando) return;
                if (node.type === "subprocesso" && node.data.fluxoRefId) {
                  if (cliente && fluxo && !erroReferencia(cliente, fluxo.id, node.data.fluxoRefId)) useBlueprint.getState().abrirSubprocesso(node.data.fluxoRefId);
                  return;
                }
                if (!duploCliqueAbreEdicao(ultimoPonteiro.current)) return;
                const tipo = tipoDoNo(node as unknown as EtapaNode);
                const tituloFase = tipo === "raia" && evento.target instanceof Element &&
                  evento.target.closest('[data-testid="nome-raia"]');
                if (tipo === "etapa" || tituloFase) {
                  ultimoClique.current = null;
                  editar(null);
                  renomear(node.id);
                }
              }}
              onPaneClick={() => {
                if (conectando) return;
                setArestaId(null);
                editar(null);
                selecionar({ etapaSelecionadaId: null });
              }}
              deleteKeyCode={conectando || modelosAbertos ? null : ["Backspace", "Delete"]}
              // Navegação: roda = zoom (no ponteiro); arrastar o fundo, botão do meio,
              // Espaço + arrastar ou dois dedos no trackpad = mover. Duplo clique não dá zoom.
              zoomOnScroll
              panOnScroll={false}
              zoomOnPinch
              panOnDrag={[0, 1]}
              // O Espaço é tratado em useNavegacaoCanvas; o do React Flow impediria acionar botões pelo teclado na página toda.
              panActivationKeyCode={null}
              zoomOnDoubleClick={false}
              minZoom={ZOOM_MINIMO}
              maxZoom={2}
              fitView={!selecionada}
              fitViewOptions={ENQUADRAR}
            >
              <Background />
              {conectando && (
                <Panel position="top-center" className="pointer-events-none max-sm:!top-12">
                  <p role="status" data-testid="dica-conectar" className="rounded-md border border-blue-200 bg-white/95 px-2 py-1 text-xs text-blue-900 shadow-sm">
                    {origemConexao ? t("canvas.conectarDestino") : t("canvas.conectarOrigem")} · {t("canvas.escCancela")}
                  </p>
                </Panel>
              )}
              {desenhandoRaia && (
                <DesenhoFase
                  cenario={cenario}
                  cancelar={() => setDesenhandoRaia(false)}
                  criarVazia={() => {
                    setDesenhandoRaia(false);
                    adicionar("raia");
                    requestAnimationFrame(() => requestAnimationFrame(enquadrar));
                  }}
                  selecionarRaia={(id) => {
                    setDesenhandoRaia(false);
                    setArestaId(null);
                    selecionar({ etapaSelecionadaId: id });
                  }}
                />
              )}
              <Panel
                position="top-right"
                className="!pointer-events-none [&_:is(button,input,label,select,summary,textarea,[title])]:pointer-events-auto"
              >
                <div className="flex flex-col items-end gap-1.5">
                  <Ferramentas cliente={cliente} cenario={cenario} temProposto={!!fluxo.proposto} conectando={conectando} onConectar={alternarConexao} />
                  {/* v0.6.0: consolidado do processo; some quando o painel do fluxo (mesmos números) está aberto.
                      UX-nota: A (some com atividade selecionada, volta ao fechar) em vez de B (recolhido cobrindo o card). */}
                  {!selecionada && !(asideAberto && !aresta) && (
                    <ConsolidadoFluxoCanvas
                      estimativa={aberto === "proposto" && estadoDoProposto(fluxo) === "rascunho"}
                      dados={calculos.dados}
                      cenario={calculos.cenario}
                      outro={calculos.outro}
                      premissas={fluxo.premissas}
                      clienteId={cliente.id}
                      fluxoId={fluxo.id}
                      onIrPara={irParaElemento}
                    />
                  )}
                </div>
              </Panel>
              <ControlesCanvas enquadrar={enquadrar} nosNoMapa={nosNoMapa} />
              {continua && (
                <Panel position="bottom-center" className="pointer-events-none">
                  <p role="status" data-testid="aviso-continuidade" className="whitespace-nowrap rounded-full border border-gray-200 bg-white/95 px-3 py-1 text-xs text-gray-600 shadow-sm">
                    {t("canvas.continua")}
                  </p>
                </Panel>
              )}
              {/* Auditoria N3: legenda e dica de navegação empilhadas na mesma coluna (antes se sobrepunham em 1366–1920 px). */}
              {/* Reteste de 23/12: com um card selecionado, legenda e dica cobriam cards do canto inferior.
                  O painel lateral já explica o card escolhido; as duas voltam ao desmarcar. */}
              <Panel position="bottom-left" style={{ left: 44 }} className={`flex flex-col items-start gap-1.5 max-sm:!left-16 ${etapaSelecionadaId ? "!hidden" : ""}`} data-testid="legenda-e-dica">
                {(avisos.length > 0 || marcasPontos.length > 0 || cenario.nodes.length > 0) && (
                  <div className="max-sm:hidden">
                    <LegendaPontos marcas={marcasPontos} cliente={cliente} cenario={cenario} temHandoff={calculos.handoffs.size > 0} />
                  </div>
                )}
                <div className="max-sm:hidden" data-testid="dica-navegacao-area">
                  <DicaNavegacao />
                </div>
              </Panel>
            </ReactFlow>
          </ContextoCanvas.Provider>
        <BarraStatus
          nomeFluxo={nomeExibicaoFluxo(limparNomeExemplo(fluxo.nome))}
          aberto={aberto}
          estado={aberto === "proposto" ? estadoDoProposto(fluxo) : null}
          onEstado={(e) => useBlueprint.getState().definirEstadoProposto(fluxo.id, e)}
          onExcluir={excluirProposto}
          problemas={avisos}
          temElementos={cenario.nodes.length > 0}
          irPara={irParaElemento}
        />
        </div>
        </div>
      )}

      {asideAberto && (
        <aside
          ref={painelLateral}
          // Celular: início, fim e decisão têm pouco a editar, e a folha fica só da altura do conteúdo.
          className={`relative w-80 shrink-0 border-l bg-white overflow-auto max-sm:absolute max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-30 max-sm:w-full max-sm:rounded-t-xl max-sm:border-l-0 max-sm:border-t max-sm:shadow-2xl ${selecionada && ["inicio", "fim", "decisao"].includes(tipoDoNo(selecionada)) ? "max-sm:max-h-[62%]" : "max-sm:h-[62%]"}`}
          aria-label={t("canvas.painelLateral")}
          onClickCapture={(e) => {
            if (!engolirClique.current) return;
            engolirClique.current = false;
            e.preventDefault();
            e.stopPropagation();
          }}
          onPointerDownCapture={(e) => {
            // Toque: o 2º toque rápido caiu na folha que acabou de abrir por cima — ignora (não aciona nada).
            const fantasma = duploCliqueNoPainel(ultimoToque.current, performance.now());
            ultimoToque.current = null;
            if (fantasma) {
              engolirClique.current = true;
              setTimeout(() => (engolirClique.current = false), 600);
              e.preventDefault();
              e.stopPropagation();
              return;
            }
            engolirClique.current = false;
            // Duplo clique cujo 2º clique caiu no painel recém-aberto: vale como duplo clique no card.
            const ultimo = ultimoClique.current;
            const perto = ultimo && Math.hypot(e.clientX - ultimo.x, e.clientY - ultimo.y) <= 6;
            const id = perto ? duploCliqueNoPainel(ultimo, performance.now()) : null;
            ultimoClique.current = null;
            if (id) {
              e.preventDefault();
              e.stopPropagation();
              editar(null);
              renomear(id);
            }
          }}
        >
          <button
            onClick={fecharPainel}
            aria-label={t("canvas.fecharPainel")}
            title={t("canvas.fecharPainelTitulo")}
            className="absolute right-2 top-2 z-10 rounded-md p-1 text-gray-600 hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X size={16} aria-hidden="true" />
          </button>
          {aresta && !selecionada ? (
            <PainelConexao aresta={aresta} cenario={cenario} campo={campoRotulo} fechar={() => setArestaId(null)} />
          ) : selecionada ? (
            <PainelEtapa
              key={selecionada.id}
              etapa={selecionada}
              cliente={cliente}
            />
          ) : (
            <PainelFluxo
              pedidoAnalise={pedidoAnalise}
              fluxo={fluxo}
              cenario={cenario}
              cliente={cliente}
              titulo={`${fluxo.nome} · ${aberto === "proposto" ? t("comum.proposto") : t("comum.atual")}`}
            />
          )}
        </aside>
      )}
    </div>
  );
}
