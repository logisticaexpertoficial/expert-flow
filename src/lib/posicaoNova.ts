// Bloco 2 — Onde nasce um card novo: numa área livre DENTRO da fase, sem cobrir outros quadros.
// Função pura (sem React): recebe o cenário e devolve a posição (canto superior esquerdo) e, se preciso,
// a nova largura da fase (style.width — o mesmo campo que o redimensionar já grava; sem mudança de esquema).
import { INFO_ELEMENTO, tamanhoNo, tipoDoNo } from "./elementos.ts";
import { LARGURA_CABECALHO_RAIA_DISTANTE } from "./lod.ts";
import type { Cenario, EtapaNode, TipoNo } from "./tipos.ts";

type Ponto = { x: number; y: number };
type Caixa = { x: number; y: number; largura: number; altura: number };

/** Folga mínima entre quadros. */
export const FOLGA_CARD = 24;
/** Altura do cabeçalho da fase (nome + totais) — o card não nasce em cima dele. */
export const TOPO_FASE = 44;
/** Passo da busca por espaço livre (px do desenho). */
const PASSO = 24;
/**
 * Altura real aproximada do card de atividade aberto (cargo, sistema e custo — Bloco 2).
 * Usada quando o React Flow ainda não mediu o nó (ex.: dados recém-carregados).
 */
export const ALTURA_CARD_ESTIMADA = 128;

export type ResultadoPosicao = {
  posicao: Ponto;
  /** Fase onde o card nasceu (null = sem fases no desenho). */
  faseId: string | null;
  /** Quando a fase está cheia: nova largura para caber o card à direita. */
  novaLarguraFase?: number;
};

function caixaNo(n: EtapaNode): Caixa {
  const t = tamanhoNo(n);
  const medido = typeof n.height === "number" && n.height > 0;
  const altura = tipoDoNo(n) === "etapa" && !medido ? Math.max(t.altura, ALTURA_CARD_ESTIMADA) : t.altura;
  return { x: n.position.x, y: n.position.y, largura: t.largura, altura };
}

export function tamanhoNovo(tipo: TipoNo): { largura: number; altura: number } {
  const info = INFO_ELEMENTO[tipo];
  return { largura: info.largura, altura: tipo === "etapa" ? ALTURA_CARD_ESTIMADA : info.altura };
}

const cruza = (a: Caixa, b: Caixa, folga: number) =>
  a.x < b.x + b.largura + folga && b.x < a.x + a.largura + folga && a.y < b.y + b.altura + folga && b.y < a.y + a.altura + folga;

const contem = (r: Caixa, p: Ponto) => p.x >= r.x && p.x <= r.x + r.largura && p.y >= r.y && p.y <= r.y + r.altura;

/** Fases do desenho, de cima para baixo / esquerda para direita. */
export function fasesOrdenadas(cenario: Cenario, ocultas: ReadonlySet<string> = new Set()): EtapaNode[] {
  return cenario.nodes
    .filter((n) => tipoDoNo(n) === "raia" && !ocultas.has(n.id))
    .sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);
}

/** A fase menor que contém o ponto (fases podem se sobrepor; vence a mais específica). */
export function faseNoPonto(cenario: Cenario, p: Ponto, ocultas: ReadonlySet<string> = new Set()): EtapaNode | null {
  let melhor: EtapaNode | null = null;
  let area = Infinity;
  for (const f of fasesOrdenadas(cenario, ocultas)) {
    const c = caixaNo(f);
    if (!contem(c, p)) continue;
    if (c.largura * c.altura < area) {
      melhor = f;
      area = c.largura * c.altura;
    }
  }
  return melhor;
}

/**
 * Escolhe a fase-alvo: a do ponto (soltar/arrastar), senão a do nó selecionado (ou a própria fase selecionada),
 * senão a que está no centro da tela, senão a primeira.
 */
export function escolherFase(
  cenario: Cenario,
  op: { alvo?: Ponto | null; selecionadoId?: string | null; centroTela?: Ponto | null; ocultas?: ReadonlySet<string> },
): EtapaNode | null {
  const ocultas = op.ocultas ?? new Set<string>();
  const fases = fasesOrdenadas(cenario, ocultas);
  if (!fases.length) return null;
  if (op.alvo) return faseNoPonto(cenario, op.alvo, ocultas);
  if (op.selecionadoId) {
    const sel = cenario.nodes.find((n) => n.id === op.selecionadoId);
    if (sel && tipoDoNo(sel) === "raia" && !ocultas.has(sel.id)) return sel;
    const raiaId = sel?.raiaId;
    const f = raiaId ? fases.find((x) => x.id === raiaId) : undefined;
    if (f) return f;
    if (sel) {
      const c = caixaNo(sel);
      const g = faseNoPonto(cenario, { x: c.x + c.largura / 2, y: c.y + c.altura / 2 }, ocultas);
      if (g) return g;
    }
  }
  if (op.centroTela) {
    const f = faseNoPonto(cenario, op.centroTela, ocultas);
    if (f) return f;
  }
  return fases[0];
}

export function haEspacoPara(cenario: Cenario, tipo: TipoNo, posicao: Ponto): boolean {
  const caixa = { ...posicao, ...tamanhoNovo(tipo) };
  return !cenario.nodes.some((n) => tipoDoNo(n) !== "raia" && cruza(caixa, caixaNo(n), FOLGA_CARD - 1));
}

/**
 * Posição livre para um elemento novo.
 * - Com fase: varre a área útil da fase (depois da calha do nome e abaixo do cabeçalho), linha a linha,
 *   e devolve o primeiro lugar que não cobre nenhum quadro (com folga). Com `alvo` (soltar), procura o lugar
 *   livre mais perto do ponto dentro da fase. Se a fase estiver cheia, põe à direita do último quadro
 *   e devolve `novaLarguraFase`.
 * - Sem fase: procura o primeiro lugar livre numa grade a partir do canto, sem cobrir nada.
 */
export function posicaoLivre(
  cenario: Cenario,
  tipo: TipoNo,
  op: { alvo?: Ponto | null; alinhamentos?: Ponto[]; selecionadoId?: string | null; centroTela?: Ponto | null; ocultas?: ReadonlySet<string> } = {},
): ResultadoPosicao {
  const tam = tamanhoNovo(tipo);
  const obstaculos = cenario.nodes.filter((n) => tipoDoNo(n) !== "raia").map(caixaNo);
  const livre = (p: Ponto) => !obstaculos.some((o) => cruza({ ...p, ...tam }, o, FOLGA_CARD - 1));
  const centrar = (p: Ponto): Ponto => ({ x: p.x - tam.largura / 2, y: p.y - tam.altura / 2 });
  const fase = tipo === "raia" ? null : escolherFase(cenario, op);

  if (!fase) {
    const alinhada = op.alinhamentos?.find(livre);
    if (alinhada) return { posicao: alinhada, faseId: null };
    if (op.alvo) {
      const p = { x: op.alvo.x - tam.largura / 2, y: op.alvo.y - tam.altura / 2 };
      const abaixo = { x: p.x, y: Math.max(p.y, ...obstaculos.map((o) => o.y + o.altura + FOLGA_CARD)) };
      return { posicao: maisPerto(p, livre) ?? abaixo, faseId: null };
    }
    // Sem ponto escolhido: perto do que a pessoa está vendo, e não no canto do desenho.
    if (op.centroTela) {
      const q = maisPerto(centrar(op.centroTela), livre);
      if (q) return { posicao: q, faseId: null };
    }
    // Grade antiga (4 colunas de 260 × 160), agora pulando o que já está ocupado.
    for (let i = 0; i < 400; i++) {
      const p = { x: 40 + (i % 4) * 260, y: 80 + Math.floor(i / 4) * 160 };
      if (livre(p)) return { posicao: p, faseId: null };
    }
    return { posicao: { x: 40, y: 80 + Math.ceil(cenario.nodes.length / 4) * 160 }, faseId: null };
  }

  const r = caixaNo(fase);
  const filhos = obstaculos.filter((o) => contem(r, { x: o.x + o.largura / 2, y: o.y + o.altura / 2 }));
  const minDx = filhos.length ? Math.min(...filhos.map((o) => o.x - r.x)) : null;
  const x0 = r.x + Math.max(FOLGA_CARD, minDx ?? LARGURA_CABECALHO_RAIA_DISTANTE + 8);
  const y0 = r.y + TOPO_FASE;
  const xMax = r.x + r.largura - FOLGA_CARD / 2 - tam.largura;
  const yMax = Math.max(y0, r.y + r.altura - 8 - tam.altura);
  const dentro = (p: Ponto) => p.x >= x0 && p.x <= xMax && p.y >= y0 && p.y <= yMax;

  const alinhada = op.alinhamentos?.find((p) => dentro(p) && livre(p));
  if (alinhada) return { posicao: alinhada, faseId: fase.id };

  const perto = op.alvo ?? op.centroTela;
  if (perto) {
    const c0 = centrar(perto);
    const p = { x: Math.min(Math.max(c0.x, x0), Math.max(x0, xMax)), y: Math.min(Math.max(c0.y, y0), yMax) };
    const q = maisPerto(p, (c) => dentro(c) && livre(c));
    if (q) return { posicao: q, faseId: fase.id };
  }
  if (!op.alvo) {
    for (let y = y0; y <= yMax; y += PASSO)
      for (let x = x0; x <= xMax; x += PASSO) if (livre({ x, y })) return { posicao: { x, y }, faseId: fase.id };
  }

  // Fase cheia: à direita do último quadro dela (na primeira linha que estiver livre) e alarga a fase.
  const xDir = Math.max(x0, ...filhos.map((o) => o.x + o.largura + FOLGA_CARD));
  // Quadros de fora da fase podem ocupar essa faixa: avança para a direita até achar lugar livre (sem cobrir ninguém).
  let posicao: Ponto = { x: xDir, y: y0 };
  busca: for (let x = xDir; x <= xDir + 4000; x += PASSO)
    for (let y = y0; y <= yMax; y += PASSO)
      if (livre({ x, y })) {
        posicao = { x, y };
        break busca;
      }
  // Se foi preciso pular quadros de outras fases/vizinhos, alargar esta fase os engoliria: o card nasce solto.
  if (posicao.x !== xDir) return { posicao, faseId: null };
  const largura = posicao.x + tam.largura + FOLGA_CARD - r.x;
  return { posicao, faseId: fase.id, novaLarguraFase: largura > r.largura ? largura : undefined };
}

/** Busca em anéis (passo de 24 px) o ponto mais próximo que satisfaz `ok`. */
function maisPerto(p: Ponto, ok: (c: Ponto) => boolean, raioMax = 40): Ponto | null {
  if (ok(p)) return p;
  for (let anel = 1; anel <= raioMax; anel++) {
    let melhor: Ponto | null = null;
    let d = Infinity;
    for (let i = -anel; i <= anel; i++)
      for (const [dx, dy] of [[i, -anel], [i, anel], [-anel, i], [anel, i]]) {
        const c = { x: p.x + dx * PASSO, y: p.y + dy * PASSO };
        const dc = Math.hypot(dx, dy);
        if (dc < d && ok(c)) {
          melhor = c;
          d = dc;
        }
      }
    if (melhor) return melhor;
  }
  return null;
}
