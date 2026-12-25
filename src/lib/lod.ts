import type { Cenario } from "./tipos.ts";
import { palavrasTitulo } from "./tituloCanvas.ts";

// Nível de detalhe (LOD) dos cards conforme o zoom do canvas.
// Perto: card completo. Distante: só título + R$/mês, com fonte maior (legível de longe).

export type NivelDetalhe = "completo" | "distante";

// UX-nota: opção mais simples: limiar 0,86, sem fonte extra no card completo (detalhes de perto/tooltip).
/**
 * Abaixo deste zoom o card vira resumo (título e R$/mês, com fonte compensada).
 * 0,86 é o menor zoom em que o título do card completo (text-sm, 14 px) ainda dá 12 px na tela.
 */
export const LIMIAR_DISTANTE = 0.86;

/** Zoom mínimo do canvas. */
export const ZOOM_MINIMO = 0.25;
/** UX-26: no celular o fluxo abre cabendo na largura, até este zoom (o resumo "distante" mantém o texto legível). */
export const ZOOM_ABERTURA_MINIMO_CELULAR = 0.28;

const FONTE_TELA = 15;
const FONTE_MIN = 22;
const FONTE_MAX = 40;

/** Fonte do valor (R$/mês) no resumo, relativa à do título. */
export const fonteValorDistante = (fonteTitulo: number) => Math.round(fonteTitulo * 0.92);

/** Lado (px no desenho) do ponto de custo pendente no resumo: ≈0,6em da fonte do valor. */
export const tamanhoPontoDistante = (fonteValor: number) => Math.round(fonteValor * 0.6);

export function nivelDetalhe(zoom: number): NivelDetalhe {
  return Number.isFinite(zoom) && zoom < LIMIAR_DISTANTE ? "distante" : "completo";
}

/**
 * Tamanho (px no desenho) do título no resumo: compensa o zoom para manter ~15 px na tela,
 * com teto de 40 px (10 px na tela no zoom mínimo). O resumo é uma sobreposição sobre o card,
 * então a altura do nó não muda com o zoom (nada de reatribuir raias ao dar zoom).
 */
export function fonteDistante(zoom: number): number {
  const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  return Math.round(Math.min(FONTE_MAX, Math.max(FONTE_MIN, FONTE_TELA / z)));
}

/** Fonte do nome fora do círculo ou do losango (início, fim e Decisão). */
export function fonteRotuloElemento(zoom: number): number {
  const z = zoomArredondado(zoom);
  return nivelDetalhe(z) === "distante" ? Math.max(13, Math.round(fonteDistante(z) * 0.65)) : 12;
}

/** Zoom arredondado (passos de 0,05) para os cards não re-renderizarem a cada quadro do zoom. */
export const zoomArredondado = (zoom: number) => Math.round(zoom * 20) / 20;

/**
 * v0.7.0 — Altura máxima (px no desenho) do resumo de longe de uma atividade: título em até 2 linhas
 * (line-height 1,3) + valor em até 2 linhas (1,25) + margem e respiro. Os modelos espaçam as raias
 * para que esse resumo nunca cubra o card da raia de baixo.
 */
export function alturaResumoDistante(fonteTitulo: number = FONTE_MAX): number {
  return Math.ceil(2 * 1.3 * fonteTitulo + 2 * 1.25 * fonteValorDistante(fonteTitulo) + 4 + 12);
}

/**
 * v0.7.0 — De longe, o cabeçalho da raia (nome + R$/mês) fica na calha à esquerda, com esta largura
 * máxima (px no desenho), quebrando em linhas. Os modelos começam os cards depois da calha, então o
 * cabeçalho nunca passa por baixo de um card nem é coberto pelo resumo do card da raia de cima.
 */
export const LARGURA_CABECALHO_RAIA_DISTANTE = 280;

/** Calha mínima (px no desenho) quando o fluxo importado começa os cards mais perto da borda da raia. */
export const LARGURA_CABECALHO_RAIA_MINIMA = 120;

/**
 * Largura do cabeçalho da raia de longe: a calha padrão, mas nunca passando por baixo do primeiro
 * elemento da raia (fluxos importados podem começar os cards antes de 280).
 */
export function larguraCalhaRaia(primeiroX: number | null): number {
  if (primeiroX === null || !Number.isFinite(primeiroX)) return LARGURA_CABECALHO_RAIA_DISTANTE;
  return Math.max(LARGURA_CABECALHO_RAIA_MINIMA, Math.min(LARGURA_CABECALHO_RAIA_DISTANTE, Math.floor(primeiroX - 8)));
}

/** Piso desejado dos títulos do canvas, sujeito à largura disponível. */
export const PISO_TELA_TITULO = 11;

function fonteComPiso(base: number, zoom: number): number {
  const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  return Math.max(base, Math.ceil(PISO_TELA_TITULO / z));
}

export function fonteNomeRaia(zoom: number): number {
  return fonteComPiso(16, zoom);
}

/** Reserva as bordas e o espaçamento interno do card mais estreito. */
export function tetoTituloAtividade({ nodes }: Cenario, larguraEm = (palavra: string) => palavra.length * LARGURA_CARACTERE_EM): number {
  let teto = FONTE_MAX;
  for (const no of nodes) {
    if (no.type && no.type !== "etapa" && no.type !== "subprocesso") continue;
    for (const palavra of palavrasTitulo(no.data.label)) {
      teto = Math.min(teto, Math.floor((208 - 6 - 16) / larguraEm(palavra)));
    }
  }
  return Math.max(1, teto);
}

export function fonteTituloAtividade(zoom: number, teto: number): number {
  const arredondado = zoomArredondado(zoom);
  if (nivelDetalhe(arredondado) === "completo") return 14;
  return Math.min(teto, fonteComPiso(fonteDistante(arredondado), zoom));
}

/** Zoom mínimo ao abrir um fluxo: abaixo disso nomes de raia e títulos ficam ilegíveis. */
export const ZOOM_ABERTURA_MINIMO = 0.5;

/** Margem (px na tela) à direita para o card consolidado (w-56 = 224) não cobrir a última coluna. */
export const MARGEM_CONSOLIDADO = 248;

/** Auditoria N4: margem (px na tela) à esquerda para a paleta de ferramentas aberta (borda direita ≈140) não cobrir o Início. */
export const MARGEM_PALETA = 150;
/** Auditoria N4: a paleta aberta ocupa ~330 px do topo do desenho; abaixo disso o fluxo não precisa dar folga a ela. */
export const ALTURA_PALETA = 330;

/** Folga mínima (px na tela) entre o fluxo e a borda direita, mesmo sem o card consolidado. */
const FOLGA_DIREITA = 24;

type Caixa = { x: number; y: number; width: number; height: number };
/** Card com o tipo do elemento, para achar o início e contar atividades. */
type CardInicio = Caixa & { tipo?: string };

/**
 * Enquadramento de abertura legível: se "mostrar tudo" ficou abaixo de 0,5, enquadra pela largura
 * (zoom entre 0,5 e 1), alinha no topo e deixa a rolagem vertical para o resto do fluxo.
 * Com zoom já legível, só reenquadra se o fluxo invade a margem direita (informe `xAtual`): nunca
 * amplia (o fluxo continua cabendo na altura) e mantém a centralização vertical.
 * `null` = o enquadramento atual já serve. `esquerda` = folga para a paleta flutuante;
 * `direita` = margem reservada para o card consolidado (0 no celular, onde ele fica recolhido).
 */
export function enquadramentoLegivel(
  limites: Caixa,
  largura: number,
  altura: number,
  zoomAtual: number,
  esquerda = 64,
  direita = MARGEM_CONSOLIDADO,
  xAtual?: number,
  /** UX-26: piso do zoom de abertura. O celular aceita um piso menor para o fluxo caber na largura. */
  piso = ZOOM_ABERTURA_MINIMO,
): { x: number; y: number; zoom: number } | null {
  if (!(largura > 0 && altura > 0 && limites.width > 0 && limites.height > 0)) return null;
  const margem = Math.max(FOLGA_DIREITA, direita);
  const legivel = zoomAtual >= piso;
  const invade = xAtual !== undefined && (xAtual + (limites.x + limites.width) * zoomAtual > largura - margem || esquerda > 64 && xAtual + limites.x * zoomAtual < esquerda);
  if (legivel && !invade) return null;
  const util = largura - esquerda - margem;
  const zoom = Math.min(legivel ? zoomAtual : 1, Math.max(piso, util / limites.width));
  const larguraTela = limites.width * zoom;
  const x = (larguraTela <= util ? esquerda + (util - larguraTela) / 2 : esquerda) - limites.x * zoom;
  const topo = legivel ? Math.max(24, (altura - limites.height * zoom) / 2) : 24;
  return { x, y: topo - limites.y * zoom, zoom };
}

/**
 * "Mostrar tudo" puro (mesma conta do getViewportForBounds do React Flow 11): centraliza os limites
 * na tela com folga `padding`, zoom limitado a [minZoom, maxZoom].
 */
export function mostrarTudo(
  limites: Caixa,
  largura: number,
  altura: number,
  minZoom = ZOOM_MINIMO,
  maxZoom = 1,
  padding = 0.15,
): { x: number; y: number; zoom: number } {
  const zoomX = largura / (limites.width * (1 + padding));
  const zoomY = altura / (limites.height * (1 + padding));
  const zoom = Math.min(maxZoom, Math.max(minZoom, Math.min(zoomX, zoomY)));
  return {
    x: largura / 2 - (limites.x + limites.width / 2) * zoom,
    y: altura / 2 - (limites.y + limites.height / 2) * zoom,
    zoom,
  };
}

/**
 * Enquadramento de abertura (montagem do desenho e botão Enquadrar): sempre parte do "mostrar tudo"
 * calculado a partir dos limites dos nós e só depois aplica a abertura legível. Nunca reaproveita o
 * viewport atual: um fitView fora do lugar (ex.: nós no canto inferior direito com zoom ≥ 0,5)
 * não pode ser mantido. `null` só quando não há tela/nós medidos.
 */
export function enquadramentoAbertura(
  limites: Caixa,
  largura: number,
  altura: number,
  esquerda = 64,
  direita = MARGEM_CONSOLIDADO,
  opcoes: { minZoom?: number; maxZoom?: number; padding?: number; piso?: number; paleta?: { largura: number; altura: number } } = {},
): { x: number; y: number; zoom: number } | null {
  if (!(largura > 0 && altura > 0 && limites.width > 0 && limites.height > 0)) return null;
  const tudo = mostrarTudo(limites, largura, altura, opcoes.minZoom ?? ZOOM_MINIMO, opcoes.maxZoom ?? 1, opcoes.padding ?? 0.15);
  const base = enquadramentoLegivel(limites, largura, altura, tudo.zoom, esquerda, direita, tudo.x, opcoes.piso) ?? tudo;
  const p = opcoes.paleta;
  // Auditoria N4: só dá folga à paleta flutuante quando o fluxo de fato começa sob ela (canto superior esquerdo).
  if (p && base.y + limites.y * base.zoom < p.altura && base.x + limites.x * base.zoom < p.largura) {
    return enquadramentoLegivel(limites, largura, altura, tudo.zoom, p.largura, direita, tudo.x, opcoes.piso) ?? base;
  }
  return base;
}

type AreaTela = { esquerda: number; topo: number; direita: number; base: number };

/**
 * Enquadra o fluxo inteiro na área livre do desenho: entre a paleta e o card de custo ou, se couber maior,
 * na faixa abaixo dos dois. `null` = nenhuma das áreas mostra o fluxo com zoom de leitura (≥ `piso`).
 */
export function enquadramentoLivre(limites: Caixa, areas: readonly AreaTela[], piso = ZOOM_ABERTURA_MINIMO): { x: number; y: number; zoom: number } | null {
  if (!(limites.width > 0 && limites.height > 0)) return null;
  let melhor: { x: number; y: number; zoom: number } | null = null;
  for (const a of areas) {
    const largura = a.direita - a.esquerda;
    const altura = a.base - a.topo;
    const zoom = Math.min(1, largura / limites.width, altura / limites.height);
    if (!(zoom >= piso) || (melhor && zoom <= melhor.zoom)) continue;
    melhor = {
      x: a.esquerda + (largura - limites.width * zoom) / 2 - limites.x * zoom,
      y: a.topo + (altura - limites.height * zoom) / 2 - limites.y * zoom,
      zoom,
    };
  }
  return melhor;
}

/** Retângulos flutuantes nos cantos (controles, miniatura), em px relativos à tela do desenho. */
type Canto = { left: number; top: number; right: number; bottom: number };

/** Verdadeiro se, neste enquadramento, algum elemento (fase ou card) fica por baixo de um dos cantos. */
export function cobreElemento(vp: { x: number; y: number; zoom: number }, elementos: readonly Caixa[], cantos: readonly Canto[]): boolean {
  return elementos.some((e) => {
    const left = vp.x + e.x * vp.zoom, top = vp.y + e.y * vp.zoom;
    const right = left + e.width * vp.zoom, bottom = top + e.height * vp.zoom;
    return cantos.some((c) => left < c.right && right > c.left && top < c.bottom && bottom > c.top);
  });
}

/** Para cada área que um canto invade, as duas saídas: ao lado dele ou acima dele. */
export function areasSemCantos(areas: readonly AreaTela[], cantos: readonly Canto[], larguraTela: number, folga: number): AreaTela[] {
  return cantos.reduce<AreaTela[]>((lista, c) => lista.flatMap((a) => {
    if (!(c.left < a.direita && c.right > a.esquerda && c.top < a.base && c.bottom > a.topo)) return [a];
    const aoLado = c.left + c.right < larguraTela
      ? { ...a, esquerda: Math.max(a.esquerda, c.right + folga) }
      : { ...a, direita: Math.min(a.direita, c.left - folga) };
    return [aoLado, { ...a, base: Math.min(a.base, c.top - folga) }];
  }), [...areas]);
}

/** Faixa de zoom em que o resumo dos cards se lê bem na tela do celular. */
const ZOOM_TRECHO_MINIMO = 0.45;
const ZOOM_TRECHO_MAXIMO = 0.8;

/** Quanto o nome embaixo do círculo de início passa para a esquerda dele no primeiro quadro (mais que isso traria o cabeçalho da fase). */
const SOBRA_NOME_INICIO = 20;
/** Piso de zoom para caber o início e duas atividades inteiras. */
const ZOOM_DUAS_ATIVIDADES = 0.35;

/**
 * Começa no evento de início (o cabeçalho lateral da fase fica fora) e vai até o primeiro vão entre colunas
 * com pelo menos duas atividades inteiras. `null` = sem início, sem duas atividades ou não caberia legível.
 */
function enquadramentoDoEvento(
  cards: readonly CardInicio[], largura: number, topo: number, margem: number,
): { x: number; y: number; zoom: number } | null {
  const inicios = cards.filter((c) => c.tipo === "inicio");
  if (!inicios.length) return null;
  const origem = Math.min(...inicios.map((c) => c.x)) - SOBRA_NOME_INICIO;
  const direitas = [...new Set(cards.map((c) => c.x + c.width))].sort((a, b) => a - b);
  for (const direita of direitas) {
    const inteiras = cards.filter((c) => c.tipo === "etapa" && c.x >= origem && c.x + c.width <= direita);
    if (inteiras.length < 2) continue;
    const depois = cards.filter((c) => c.x + c.width > direita);
    const proximo = depois.length ? Math.min(...depois.map((c) => c.x)) : direita + 2 * margem;
    if (proximo < direita) continue;
    const zoom = (largura - margem) / ((direita + proximo) / 2 - origem);
    if (zoom > ZOOM_TRECHO_MAXIMO) continue;
    return zoom >= ZOOM_DUAS_ATIVIDADES ? { x: margem - origem * zoom, y: topo, zoom } : null;
  }
  return null;
}

/**
 * Celular: quando o fluxo inteiro ficaria ilegível, abre no começo dele, com o maior trecho de colunas
 * inteiras que ainda se lê. A borda direita da tela cai no vão entre colunas, sem card pela metade.
 * `null` = o fluxo inteiro já cabe legível.
 */
export function enquadramentoInicio(
  cards: readonly CardInicio[], limites: Caixa, largura: number, topo: number, margem = 8,
): { x: number; y: number; zoom: number } | null {
  if (!cards.length || !(largura > 2 * margem && limites.width > 0)) return null;
  if ((largura - 2 * margem) / limites.width >= ZOOM_TRECHO_MINIMO) return null;
  const doEvento = enquadramentoDoEvento(cards, largura, topo, margem);
  if (doEvento) return { ...doEvento, y: topo - limites.y * doEvento.zoom };
  const direitas = [...new Set(cards.map((c) => c.x + c.width))].sort((a, b) => a - b);
  let zoom: number | null = null;
  for (const direita of direitas) {
    const depois = cards.filter((c) => c.x + c.width > direita);
    const proximo = depois.length ? Math.min(...depois.map((c) => c.x)) : direita + 2 * margem;
    if (proximo < direita) continue;
    const z = (largura - margem) / ((direita + proximo) / 2 - limites.x);
    if (z >= ZOOM_TRECHO_MINIMO && z <= ZOOM_TRECHO_MAXIMO) zoom = z;
  }
  const escolhido = zoom ?? ZOOM_TRECHO_MINIMO;
  return { x: margem - limites.x * escolhido, y: topo - limites.y * escolhido, zoom: escolhido };
}

/** Largura média de um caractere (em "em") de texto semibold sem serifa — estimativa conservadora. */
const LARGURA_CARACTERE_EM = 0.62;

/**
 * v0.7.0 — Maior fonte (≤ `maxima`) em que o texto cabe na `largura` sem quebrar palavra no meio.
 * `inteiro`: o texto todo numa linha (ex.: "R$ 13 mil/mês"); senão, só a maior palavra precisa caber.
 */
export function fonteQueCabe(texto: string, largura: number, maxima: number, inteiro = false): number {
  const trecho = inteiro ? texto.trim() : texto.trim().split(/\s+/).reduce((a, b) => (b.length > a.length ? b : a), "");
  if (!trecho) return Math.round(maxima);
  return Math.max(1, Math.min(Math.round(maxima), Math.floor(largura / (LARGURA_CARACTERE_EM * trecho.length))));
}
