"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getNodesBounds,getViewportForBounds, useNodesInitialized, useStoreApi, useReactFlow, type Node } from "reactflow";

import { duracaoAnimacao } from "@/lib/movimento";
import { useBlueprint } from "@/lib/store";
import { tamanhoNo } from "@/lib/elementos";
import { areasSemCantos, cobreElemento, enquadramentoAbertura, enquadramentoInicio, enquadramentoLivre,MARGEM_CONSOLIDADO, ALTURA_PALETA, MARGEM_PALETA, ZOOM_ABERTURA_MINIMO_CELULAR, ZOOM_MINIMO } from "@/lib/lod";
import { ehCelular, ehRolagemDeTrackpad, usePreferencias } from "@/lib/preferencias";
import { dimensoesValidas, viewportValido, areaAcimaDaFolha, deslocamentoParaLiberar, EVENTO_RECOLHER_CONSOLIDADO, deslocamentoParaVisivel, grupoQueCabe, projetarNo, type Retangulo } from "@/lib/visibilidade";
import type { EtapaNode } from "@/lib/tipos";
import type { Cenario, Fluxo } from "@/lib/tipos";

// Sem animação ao abrir (evita "pulo" e coordenadas instáveis); animação curta só no botão.
export const ENQUADRAR = { padding: 0.15, maxZoom: 1 } as const;
const ENQUADRAR_ABERTURA = { minZoom: ZOOM_MINIMO, maxZoom: ENQUADRAR.maxZoom, padding: ENQUADRAR.padding };
/** UX-26: no celular o fluxo abre cabendo na largura (piso de zoom menor que o do desktop). */
const aberturaDoDispositivo = () => (ehCelular() ? { ...ENQUADRAR_ABERTURA, piso: ZOOM_ABERTURA_MINIMO_CELULAR } : { ...ENQUADRAR_ABERTURA, paleta: { largura: MARGEM_PALETA, altura: ALTURA_PALETA } });
const DURACAO_ENQUADRAR = 200;
/** Folga (px na tela) entre o fluxo enquadrado e os painéis flutuantes. */
const FOLGA_PAINEIS = 20;

/** Abertura legível (fluxo largo demais para caber): desce o desenho se a primeira tela ficaria sob a barra de ferramentas. */
function abaixoDasFerramentas(vp: { x: number; y: number; zoom: number }, limites: { x: number; y: number; width: number; height: number }, desenho: HTMLElement | null) {
  const tela = desenho?.querySelector(".react-flow")?.getBoundingClientRect();
  const barra = desenho?.querySelector('[data-testid="ferramentas-canvas"]')?.getBoundingClientRect();
  if (!tela || !barra) return vp;
  const topo = limites.y * vp.zoom + vp.y;
  const direita = (limites.x + limites.width) * vp.zoom + vp.x;
  const minimo = barra.bottom - tela.top + FOLGA_PAINEIS;
  return direita > barra.left - tela.left && topo < minimo ? { ...vp, y: vp.y + minimo - topo } : vp;
}

/** Áreas do desenho sem painéis por cima: entre a paleta e o card de custo, e a faixa abaixo dos dois. */
function areasLivres(desenho: HTMLElement | null) {
  const tela = desenho?.querySelector(".react-flow")?.getBoundingClientRect();
  if (!desenho || !tela) return [];
  const medir = (seletor: string) => {
    const r = desenho.querySelector(seletor)?.getBoundingClientRect();
    return r && r.width > 0 ? { left: r.left - tela.left, right: r.right - tela.left, top: r.top - tela.top, bottom: r.bottom - tela.top } : null;
  };
  const paleta = medir(".react-flow__panel.top.left");
  const card = medir('[data-testid="consolidado-fluxo"]');
  const ferramentas = medir('[data-testid="ferramentas-canvas"]');
  const legenda = medir(".react-flow__panel.bottom.left:not(.react-flow__controls)");
  const base = (legenda?.top ?? tela.height) - FOLGA_PAINEIS;
  const sobPaineis = Math.max(paleta?.bottom ?? 0, card?.bottom ?? 0, ferramentas?.bottom ?? 0) + FOLGA_PAINEIS;
  const esquerda = (paleta?.right ?? 0) + FOLGA_PAINEIS;
  const gaveta = document.querySelector("[data-painel-cadastro]")?.getBoundingClientRect();
  const direita = Math.min(tela.right, gaveta?.left ?? tela.right) - tela.left;
  const direitaCard = Math.min(card?.left ?? direita, direita);
  return [
    // "Conectar" e "Ver como cargo" passam da largura do card: ou o fluxo fica à esquerda deles, ou abaixo.
    { esquerda, topo: FOLGA_PAINEIS, direita: Math.min(direitaCard, ferramentas?.left ?? tela.width) - FOLGA_PAINEIS, base },
    { esquerda, topo: (ferramentas?.bottom ?? 0) + FOLGA_PAINEIS, direita: direitaCard - FOLGA_PAINEIS, base },
    { esquerda, topo: Math.max(card?.bottom ?? 0, ferramentas?.bottom ?? 0) + FOLGA_PAINEIS, direita: direita - FOLGA_PAINEIS, base },
    { esquerda: FOLGA_PAINEIS, topo: sobPaineis, direita: direita - FOLGA_PAINEIS, base },
  ];
}

/** Controles de zoom (canto inferior esquerdo) e miniatura (inferior direito), relativos à tela do desenho. */
function cantosOcupados(desenho: HTMLElement | null) {
  const tela = desenho?.querySelector(".react-flow")?.getBoundingClientRect();
  if (!desenho || !tela) return [];
  return [".react-flow__controls", ".react-flow__minimap"].flatMap((seletor) => {
    const r = desenho.querySelector(seletor)?.getBoundingClientRect();
    return r && r.width > 0 && r.height > 0 ? [{ left: r.left - tela.left, right: r.right - tela.left, top: r.top - tela.top, bottom: r.bottom - tela.top }] : [];
  });
}

/**
 * Fluxo inteiro fora dos painéis. Controles e miniatura só entram na conta quando, sem isso,
 * cobririam alguma fase ou card (em qualquer largura de tela).
 */
function enquadrarSemCobrir(limites: Parameters<typeof enquadramentoLivre>[0], nos: Node[], desenho: HTMLElement | null) {
  const areas = areasLivres(desenho);
  const vp = enquadramentoLivre(limites, areas, ZOOM_MINIMO);
  const cantos = cantosOcupados(desenho);
  if (vp && !cobreElemento(vp, nos.map((n) => getNodesBounds([n])), cantos)) return vp;
  const largura = desenho?.querySelector(".react-flow")?.getBoundingClientRect().width ?? 0;
  return enquadramentoLivre(limites, areasSemCantos(areas, cantos, largura, FOLGA_PAINEIS / 2), ZOOM_MINIMO) ?? vp;
}

/** Folga (px na tela) entre o nó selecionado e a borda do canvas. */
const MARGEM_VISIVEL = 24;

/** Espaço pressionado (fora de campos de texto): o arrasto passa por cima dos cards e move o desenho. */
function useEspacoPressionado() {
  const [ativo, setAtivo] = useState(false);
  useEffect(() => {
    // Só no canvas ou sem foco: Espaço continua acionando botões e digitando em campos.
    const noDesenho = (t: EventTarget | null) =>
      t === document.body || (t instanceof HTMLElement && !!t.closest(".react-flow, .area-desenho") && !t.closest("button, input, textarea, select"));
    const baixo = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !noDesenho(e.target)) return;
      e.preventDefault();
      setAtivo(true);
    };
    const cima = (e: KeyboardEvent) => e.code === "Space" && setAtivo(false);
    const soltar = () => setAtivo(false);
    window.addEventListener("keydown", baixo);
    window.addEventListener("keyup", cima);
    window.addEventListener("blur", soltar);
    return () => {
      window.removeEventListener("keydown", baixo);
      window.removeEventListener("keyup", cima);
      window.removeEventListener("blur", soltar);
    };
  }, []);
  return ativo;
}

export function useNavegacaoCanvas(fluxo: Fluxo | null | undefined, cenario: Cenario | undefined, arestaId: string | null) {
  const { getViewport, setViewport: aplicar, getNodes, getEdges } = useReactFlow();
  const lojaFluxo = useStoreApi();
  const setViewport = useCallback((vp: Parameters<typeof aplicar>[0], opcoes?: { duration: number }) => {
    if (!dimensoesValidas(lojaFluxo.getState()) || !viewportValido(vp)) return;
    if (opcoes?.duration && !viewportValido(getViewport())) return;
    aplicar(vp, opcoes && { duration: duracaoAnimacao(opcoes.duration) });
  }, [aplicar, getViewport, lojaFluxo]);
  const nosProntos = useNodesInitialized();
  /** Montagem do desenho ainda sem o ajuste de abertura legível (incrementa no onInit). */
  const [montagem, setMontagem] = useState(0);
  const ajustada = useRef<{ montagem: number; canvas: Element } | null>(null);
  const espaco = useEspacoPressionado();
  /** Celular: o desenho abriu só no começo; some no primeiro toque. */
  const [continua, definirContinua] = useState(false);
  useEffect(() => {
    const el = areaDesenho.current;
    if (!continua || !el) return;
    const tocar = () => definirContinua(false);
    el.addEventListener("pointerdown", tocar, { capture: true });
    return () => el.removeEventListener("pointerdown", tocar, { capture: true });
  }, [continua]);
  const etapaSelecionadaId = useBlueprint((s) => s.etapaSelecionadaId);
  const cadastro = useBlueprint((s) => s.cadastro);
  const painel = usePreferencias((s) => s.painel);
  const editandoId = usePreferencias((s) => s.editandoId);
  const visao = useBlueprint((s) => s.visao);
  const painelLateral = useRef<HTMLElement>(null);
  const areaDesenho = useRef<HTMLDivElement>(null);
  // Abertura legível: depois do "mostrar tudo", se o zoom ficou < 0,5 (fluxos altos, muitas raias),
  // enquadra pela largura e alinha no topo; o resto fica a uma rolagem. Se o fluxo invade a margem
  // do card consolidado, reenquadra para o card não cobrir a última coluna. Só uma vez por montagem.
  useEffect(() => {
    if (!montagem || !nosProntos || ajustada.current?.montagem === montagem) return;
    const canvas = areaDesenho.current?.querySelector(".react-flow");
    if (!canvas) return;
    if (etapaSelecionadaId) {
      ajustada.current = { montagem, canvas };
      return;
    }
    const quadro = requestAnimationFrame(() => {
      const { width, height } = lojaFluxo.getState();
      const nos = getNodes();
      if (!nos.length || !dimensoesValidas({ width, height })) return;
      const limites = getNodesBounds(nos);
      if (!dimensoesValidas(limites) || !Number.isFinite(limites.x) || !Number.isFinite(limites.y)) return;
      // Mesmo algoritmo do botão Enquadrar: "mostrar tudo" pelos limites dos nós e depois abertura
      // legível. Não parte do viewport atual (o fitView pode ter ficado fora do lugar, com zoom ≥ 0,5).
      const livre = ehCelular() ? null : enquadrarSemCobrir(limites, nos, areaDesenho.current);
      let vp = livre ?? enquadramentoAbertura(limites, width, height, undefined, ehCelular() ? 0 : MARGEM_CONSOLIDADO, aberturaDoDispositivo());
      // No celular o consolidado fica sobre o canto superior: começa o desenho abaixo dele.
      const ferramentas = areaDesenho.current?.querySelector<HTMLElement>(".react-flow__panel.top.right");
      const abaixo = ferramentas ? ferramentas.offsetTop + ferramentas.offsetHeight + 16 : 16;
      if (vp && ehCelular() && ferramentas) vp.y = Math.max(vp.y, abaixo - limites.y * vp.zoom);
      // Celular: fluxo largo abre no começo, em tamanho de leitura, e avisa que continua ao arrastar.
      const trecho = ehCelular() ? enquadramentoInicio(nos.filter((n) => n.type !== "raia" && !n.hidden).map((n) => ({ ...getNodesBounds([n]), tipo: n.type })), limites, width, abaixo) : null;
      if (trecho) vp = trecho;
      definirContinua(!!trecho);
      if (!vp || !viewportValido(vp) || !canvas.isConnected) return;
      setViewport(ehCelular() || livre ? vp : abaixoDasFerramentas(vp, limites, areaDesenho.current));
      ajustada.current = { montagem, canvas };
    });
    return () => cancelAnimationFrame(quadro);
  }, [montagem, nosProntos, etapaSelecionadaId, getNodes, setViewport, lojaFluxo]);
  // Botão Enquadrar: mostra o fluxo inteiro fora dos painéis; se ficaria pequeno demais, usa a abertura legível.
  const enquadrar = () => {
    const nos = getNodes();
    if (!nos.length) return;
    const { width, height } = lojaFluxo.getState();
    const limites = getNodesBounds(nos);
    if (!dimensoesValidas({ width, height }) || !dimensoesValidas(limites) || !Number.isFinite(limites.x) || !Number.isFinite(limites.y)) return;
    const livre = ehCelular() ? null : enquadrarSemCobrir(limites, nos, areaDesenho.current);
    definirContinua(false);
    const vp = livre
      ?? enquadramentoAbertura(limites, width, height, undefined, ehCelular() ? 0 : MARGEM_CONSOLIDADO, aberturaDoDispositivo())
      ?? getViewportForBounds(limites, width, height, ZOOM_MINIMO, ENQUADRAR.maxZoom, ENQUADRAR.padding);
    const ferramentas = areaDesenho.current?.querySelector<HTMLElement>(".react-flow__panel.top.right");
    if (ehCelular() && ferramentas) vp.y = Math.max(vp.y, ferramentas.offsetTop + ferramentas.offsetHeight + 16 - limites.y * vp.zoom);
    setViewport(ehCelular() || livre ? vp : abaixoDasFerramentas(vp, limites, areaDesenho.current), { duration: DURACAO_ENQUADRAR });
  };
  // Trackpad: dois dedos movem o desenho; roda do mouse e pinça (ctrl+roda) continuam no zoom do React Flow.
  useEffect(() => {
    const el = areaDesenho.current;
    if (!el) return;
    const rolar = (e: WheelEvent) => {
      if (!ehRolagemDeTrackpad(e) || (e.target as HTMLElement).closest?.(".nowheel")) return;
      e.preventDefault();
      e.stopPropagation();
      const v = getViewport();
      if (!viewportValido(v)) return;
      setViewport({ x: v.x - e.deltaX, y: v.y - e.deltaY, zoom: v.zoom });
    };
    el.addEventListener("wheel", rolar, { capture: true, passive: false });
    return () => el.removeEventListener("wheel", rolar, { capture: true });
  }, [getViewport, setViewport, visao, fluxo?.id]);

  const outroAberto = !!(
    cenario &&
    ((arestaId && cenario.edges.some((e) => e.id === arestaId)) ||
      (etapaSelecionadaId && editandoId !== etapaSelecionadaId && cenario.nodes.some((n) => n.id === etapaSelecionadaId)))
  );
  // Mede a largura efetiva após abrir gavetas. A seleção tem seu próprio ajuste mínimo.
  useEffect(() => {
    const desenho = areaDesenho.current;
    const tela = desenho?.querySelector(".react-flow");
    if (!desenho || !tela || visao !== "desenho" || etapaSelecionadaId || editandoId) return;
    let quadro = 0;
    const observador = new ResizeObserver(() => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        if (ehCelular() || ajustada.current?.canvas !== tela || !tela.isConnected) return;
        const nos = getNodes();
        if (!nos.length) return;
        const vp = enquadrarSemCobrir(getNodesBounds(nos), nos, desenho);
        if (vp) setViewport(vp);
      });
    });
    observador.observe(tela);
    const paleta = desenho.querySelector(".react-flow__panel.top.left");
    if (paleta) observador.observe(paleta);
    const ferramentas = desenho.querySelector(".react-flow__panel.top.right");
    if (ferramentas) observador.observe(ferramentas);
    return () => {
      observador.disconnect();
      cancelAnimationFrame(quadro);
    };
  }, [montagem, visao, cadastro, etapaSelecionadaId, editandoId, getNodes, setViewport]);

  // Ao selecionar (o painel abre e o canvas encolhe), se o nó ficou sob o painel ou fora da área,
  // desloca suavemente só o necessário para ele ficar visível. Já visível: não mexe.
  // Ao trocar de cenário, setViewport muda com a instância do React Flow. Cancele o quadro
  // anterior para o D3 não animar o canvas desmontado, que já mede 0 × 0.
  // O pedido da paleta tem prioridade sobre o deslocamento mínimo da seleção.
  // Medimos a área útil depois de abrir o painel, inclusive com nós virtualizados.
  const [pedido, centralizar] = useState<{ id: string } | null>(null);
  const atendido = useRef<typeof pedido>(null);
  const painelVisivel = painel || outroAberto;
  const painelAnterior = useRef(false);
  useEffect(() => {
    const painelJaAberto = painelAnterior.current;
    painelAnterior.current = painelVisivel && visao === "desenho";
    // A edição rápida posiciona seu próprio popover: não disputar duas animações.
    if (visao !== "desenho" || !etapaSelecionadaId || editandoId) return;
    const quadro = requestAnimationFrame(() => {
      const desenho = areaDesenho.current?.querySelector(".react-flow")?.getBoundingClientRect();
      // Celular: a folha inferior cobre o desenho; o card tem de ficar acima dela.
      const folha = ehCelular() ? painelLateral.current?.getBoundingClientRect() : null;
      const alvo = getNodes().find((n) => n.id === etapaSelecionadaId);
      if (!desenho || !dimensoesValidas(desenho) || !alvo || alvo.hidden) return;
      const posicao = alvo.positionAbsolute ?? alvo.position;
      if (![posicao.x, posicao.y, alvo.width ?? 0, alvo.height ?? 0].every(Number.isFinite)) return;
      const area = areaAcimaDaFolha(desenho, folha);
      const v = getViewport();
      if (!viewportValido(v)) return;
      if (pedido && pedido !== atendido.current && pedido.id === alvo.id) {
        atendido.current = pedido;
        const zoom = Math.max(v.zoom, 0.8);
        const caixa = projetarNo(alvo, tamanhoNo(alvo as EtapaNode), { x: 0, y: 0, zoom }, desenho);
        setViewport({
          x: (area.left + area.right - caixa.left - caixa.right) / 2,
          y: (area.top + area.bottom - caixa.top - caixa.bottom) / 2,
          zoom,
        }, { duration: 250 });
        return;
      }
      const no = projetarNo(alvo, tamanhoNo(alvo as EtapaNode), v, desenho);
      // Com o painel já aberto, nem a margem nem os vizinhos devem mover um card inteiro à vista.
      if (painelJaAberto && no.left >= area.left && no.right <= area.right &&
          no.top >= area.top && no.bottom <= area.bottom) return;
      // Reteste de 23/12: ao abrir o painel, o vizinho do card (ex.: o Fim depois de "Aprovar") ficava escondido.
      // Se o card e os elementos ligados direto a ele cabem juntos na área livre, mostra o grupo; senão, só o card.
      const ligados = new Set(getEdges().flatMap((e) => e.source === alvo.id ? [e.target] : e.target === alvo.id ? [e.source] : []));
      const vizinhos = getNodes()
        .filter((n) => ligados.has(n.id) && !n.hidden && n.type !== "raia")
        .map((n) => projetarNo(n, tamanhoNo(n as EtapaNode), v, desenho));
      const d = deslocamentoParaVisivel(grupoQueCabe(no, vizinhos, area, MARGEM_VISIVEL), area, MARGEM_VISIVEL);
      if (!d.x && !d.y) return;
      setViewport({ x: v.x + d.x, y: v.y + d.y, zoom: v.zoom }, { duration: 250 });
    });
    return () => cancelAnimationFrame(quadro);
  }, [etapaSelecionadaId, painelVisivel, editandoId, pedido, visao, getNodes, getEdges, getViewport, setViewport]);

  // Auditoria N5: no celular a folha da atividade cobre ~62% da tela; ao selecionar, o card sobe para a parte livre de cima.
  useEffect(() => {
    if (!ehCelular() || !etapaSelecionadaId || visao !== "desenho") return;
    if (pedido && pedido !== atendido.current && pedido.id === etapaSelecionadaId) return;
    const no = getNodes().find((n) => n.id === etapaSelecionadaId);
    if (!no || !no.width || !no.height || !no.positionAbsolute) return;
    const { width, height } = lojaFluxo.getState();
    const v = getViewport();
    if (!viewportValido(v) || !dimensoesValidas({ width, height }) ||
        ![no.positionAbsolute.x, no.positionAbsolute.y, no.width, no.height].every(Number.isFinite)) return;
    const { zoom } = v;
    const topo = (height * 0.38) / 2;
    // Espera o duplo toque terminar antes de mover o card (o segundo toque cairia no vazio e desmarcaria).
    const espera = setTimeout(() => {
      setViewport({ x: width / 2 - (no.positionAbsolute!.x + no.width! / 2) * zoom, y: topo - (no.positionAbsolute!.y + no.height! / 2) * zoom, zoom }, { duration: 200 });
    }, 400);
    return () => clearTimeout(espera);
    // Só reage à troca de seleção (não a cada arrasto/zoom do usuário).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapaSelecionadaId, visao, pedido]);

  // Teste de 23/12: sem seleção, o card de custo volta a flutuar no canto e cobria cards (ex.: o Fim depois de inserir).
  // Ao voltar para "nada selecionado" ou ao mudar o número de elementos, desloca a visão só o necessário para
  // nenhum card ficar embaixo dos painéis; se o desenho não cabe, recolhe o card de custo para uma linha.
  const quantosNos = cenario?.nodes.length ?? 0;
  useEffect(() => {
    if (visao !== "desenho" || etapaSelecionadaId || editandoId) return;
    // Não agendar na montagem, mesmo que a abertura termine entre os dois quadros.
    const abertura = ajustada.current;
    if (!abertura || abertura.montagem !== montagem || !abertura.canvas.isConnected) return;
    let quadro = requestAnimationFrame(() => {
      // Dois quadros: o card de custo só aparece depois que a seleção some.
      quadro = requestAnimationFrame(() => {
        const desenho = areaDesenho.current?.querySelector(".react-flow");
        if (!desenho || desenho !== abertura.canvas || ajustada.current !== abertura) return;
        const ret = (el: Element | null | undefined): Retangulo | null => {
          const r = el?.getBoundingClientRect();
          return r && dimensoesValidas(r) && [r.left, r.top, r.right, r.bottom].every(Number.isFinite) ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null;
        };
        const area = ret(desenho);
        if (!area) return;
        const paineis = [
          desenho.querySelector('[data-testid="consolidado-fluxo"]'),
          desenho.querySelector('[data-testid="ferramentas-canvas"]'),
          desenho.querySelector(".react-flow__panel.top.left"),
          desenho.querySelector(".react-flow__panel.bottom.left:not(.react-flow__controls)"),
        ].map(ret).filter((r): r is Retangulo => !!r);
        const nos = Array.from(desenho.querySelectorAll(".react-flow__node:not(.react-flow__node-raia)"))
          .map(ret).filter((r): r is Retangulo => !!r);
        const d = deslocamentoParaLiberar(nos, paineis, area);
        if (!d) {
          window.dispatchEvent(new CustomEvent(EVENTO_RECOLHER_CONSOLIDADO));
          return;
        }
        if (!d.x && !d.y) return;
        const v = getViewport();
        if (!viewportValido(v) || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return;
        setViewport({ x: v.x + d.x, y: v.y + d.y, zoom: v.zoom }, { duration: 250 });
      });
    });
    return () => cancelAnimationFrame(quadro);
    // Só reage à seleção, à edição e à contagem de elementos (não a cada arrasto/zoom do usuário).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapaSelecionadaId, editandoId, visao, quantosNos, fluxo?.id]);

  return { areaDesenho, painelLateral, setMontagem, enquadrar, espaco, centralizar, continua };
}
