import { HANDLE_DECISAO_NAO, HANDLE_ENTRADA_TOPO, HANDLE_SAIDA_BAIXO, tamanhoNo, tipoDoNo } from "./elementos.ts";
import { passagensPorAresta, rotuloPassagem } from "./handoffs.ts";
import type { Cargo, Cenario, EtapaNode, TipoNo } from "./tipos.ts";

// Geometria do desenho estático do fluxo (relatório). Parte das posições e tamanhos do
// canvas, reserva espaço para os títulos e traça os conectores em ângulo reto.

export const LARGURA_CAIXA = 208;
export const ALTURA_CAIXA = 84;
export const RECUO_TITULO = 10;
export const PASSO_TITULO = 14;
const MARGEM = 24;
/** Quanto o conector sai reto do elemento antes da primeira curva. */
const TOCO = 18;

const grafemas = new Intl.Segmenter("pt-BR", { granularity: "grapheme" });

/** Larguras conservadoras em em para Inter e as fontes sem serifa do SVG exportado. */
function larguraGrafema(texto: string): number {
  const letra = texto.normalize("NFD").replace(/\p{Mark}/gu, "");
  if (letra.length === 1 && " ilIjft.,:;'!|[](){}\"-".includes(letra)) return 0.45;
  if (/^[MWmw@%&]$/.test(letra)) return 1.1;
  if (/^[A-Z]$/.test(letra)) return 0.85;
  if (/^[a-z0-9]$/.test(letra)) return 0.72;
  return 1.35;
}

function quebrarTitulo(titulo: string, larguraEm: number): string[] {
  const linhas: string[] = [];
  let linha = "";
  let medida = 0;
  for (const palavra of titulo.trim().split(/\s+/)) {
    const partes = Array.from(grafemas.segment(palavra), ({ segment }) => ({ segment, largura: larguraGrafema(segment) }));
    const larguraPalavra = partes.reduce((soma, parte) => soma + parte.largura, 0);
    if (linha) {
      const espaco = larguraGrafema(" ");
      if (medida + espaco + larguraPalavra <= larguraEm) {
        linha += ` ${palavra}`;
        medida += espaco + larguraPalavra;
        continue;
      }
      linhas.push(linha);
      linha = "";
      medida = 0;
    }
    for (const { segment, largura } of partes) {
      if (linha && medida + largura > larguraEm) {
        linhas.push(linha);
        linha = "";
        medida = 0;
      }
      linha += segment;
      medida += largura;
    }
  }
  linhas.push(linha);
  return linhas;
}

/** Fonte mínima do título no desenho do relatório: abaixo disso o texto pode passar da forma, mas não quebra palavra. */
export const FONTE_MINIMA_TITULO = 9;
/** Quanto a linha pode passar da largura útil (fração) para não partir uma palavra. */
const FOLGA_TITULO = 1.6;

/** Largura (em) da palavra mais longa do título. */
function maiorPalavraEm(titulo: string): number {
  return Math.max(0, ...titulo.trim().split(/\s+/).map((palavra) =>
    Array.from(grafemas.segment(palavra)).reduce((soma, { segment }) => soma + larguraGrafema(segment), 0)));
}

/**
 * O desenho exportável cresce até acomodar o título inteiro.
 * Teste de 23/12: "Iníci o" e "diver gênci a?" no relatório. A quebra acontece só entre palavras:
 * a fonte diminui até a palavra mais longa caber (mínimo 9) e, se ainda assim não couber, a linha passa um pouco
 * da forma em vez de partir a palavra.
 */
export function layoutTituloAtividade(titulo: string, largura: number, alturaBase = ALTURA_CAIXA) {
  const larguraUtil = Math.max(1, largura - 2 * RECUO_TITULO);
  const palavraEm = maiorPalavraEm(titulo);
  // Palavra absurda (ex.: 150 letras sem espaço) não cabe nem passando um pouco da forma: aí quebra, como antes.
  const cabeSemPartir = palavraEm * FONTE_MINIMA_TITULO <= larguraUtil * FOLGA_TITULO;
  const fonteQueCabe = (maxima: number) => !cabeSemPartir || palavraEm === 0 ? maxima
    : Math.max(FONTE_MINIMA_TITULO, Math.min(maxima, Math.floor((larguraUtil / palavraEm) * 10) / 10));
  const larguraEm = (f: number) => cabeSemPartir ? Math.max(larguraUtil / f, palavraEm) : larguraUtil / f;
  let fonte = fonteQueCabe(12);
  let linhas = quebrarTitulo(titulo, larguraEm(fonte));
  if (linhas.length > 3 && fonte > 11) {
    fonte = fonteQueCabe(11);
    linhas = quebrarTitulo(titulo, larguraEm(fonte));
  }
  const deslocamento = (linhas.length - 1) * PASSO_TITULO;
  return { linhas, fonte, deslocamento, altura: Math.max(alturaBase, ALTURA_CAIXA + deslocamento) };
}

export type Forma = {
  id: string;
  tipo: TipoNo;
  x: number;
  y: number;
  largura: number;
  altura: number;
  node: EtapaNode;
  tituloForma: ReturnType<typeof layoutTituloAtividade>;
};
export type Ligacao = {
  id: string;
  d: string;
  rotulo: ReturnType<typeof rotuloPassagem>;
  retorno: boolean;
  /** O ícone fica no meio do traçado e os textos ficam perto da saída. */
  rx: number;
  ry: number;
};

type Ponto = { x: number; y: number };

/** Ponto de saída/entrada conforme o "handle" usado no canvas. */
function ancora(f: Forma, handle: string | null | undefined, papel: "saida" | "entrada"): { p: Ponto; dir: Ponto } {
  const cx = f.x + f.largura / 2;
  const cy = f.y + f.altura / 2;
  if (handle === HANDLE_DECISAO_NAO || handle === HANDLE_SAIDA_BAIXO) return { p: { x: cx, y: f.y + f.altura }, dir: { x: 0, y: 1 } };
  if (handle === HANDLE_ENTRADA_TOPO) return { p: { x: cx, y: f.y }, dir: { x: 0, y: papel === "entrada" ? 1 : -1 } };
  return papel === "saida" ? { p: { x: f.x + f.largura, y: cy }, dir: { x: 1, y: 0 } } : { p: { x: f.x, y: cy }, dir: { x: 1, y: 0 } };
}

function cruzaForma(p: Ponto, q: Ponto, f: Forma): boolean {
  if (p.x === q.x) {
    return p.x > f.x && p.x < f.x + f.largura &&
      Math.max(p.y, q.y) > f.y && Math.min(p.y, q.y) < f.y + f.altura;
  }
  return p.y > f.y && p.y < f.y + f.altura &&
    Math.max(p.x, q.x) > f.x && Math.min(p.x, q.x) < f.x + f.largura;
}

/** Entre as pontas dos conectores, procura uma dobra que fique fora das duas formas. */
function meioEntreFormas(a: Forma, b: Forma, s: Ponto, t: Ponto): Ponto[] {
  const colunas = [(s.x + t.x) / 2, Math.min(a.x, b.x) - TOCO, Math.max(a.x + a.largura, b.x + b.largura) + TOCO];
  const linhas = [(s.y + t.y) / 2, Math.min(a.y, b.y) - TOCO, Math.max(a.y + a.altura, b.y + b.altura) + TOCO];
  const opcoes = [
    [{ x: t.x, y: s.y }],
    [{ x: s.x, y: t.y }],
    ...colunas.map((x) => [{ x, y: s.y }, { x, y: t.y }]),
    ...linhas.map((y) => [{ x: s.x, y }, { x: t.x, y }]),
  ];
  for (const x of colunas) {
    for (const y of linhas) {
      opcoes.push([{ x, y: s.y }, { x, y }, { x: t.x, y }], [{ x: s.x, y }, { x, y }, { x, y: t.y }]);
    }
  }
  return opcoes.find((meio) => {
    const pontos = [s, ...meio, t];
    return pontos.slice(1).every((q, i) => !cruzaForma(pontos[i], q, a) && !cruzaForma(pontos[i], q, b));
  }) ?? opcoes[0];
}

/** Rota ortogonal: sai reto e entra reto. Retornos pelos pontos padrão desviam por baixo. */
export function rotaOrtogonal(a: Forma, b: Forma, handleSaida?: string | null, handleEntrada?: string | null): Ponto[] {
  const s = ancora(a, handleSaida, "saida");
  const t = ancora(b, handleEntrada, "entrada");
  const s1 = { x: s.p.x + s.dir.x * TOCO, y: s.p.y + s.dir.y * TOCO };
  const t1 = { x: t.p.x - t.dir.x * TOCO, y: t.p.y - t.dir.y * TOCO };
  const meio: Ponto[] = [];
  const saidaHorizontal = s.dir.x !== 0;
  const entradaHorizontal = t.dir.x !== 0;
  if (handleSaida === HANDLE_SAIDA_BAIXO || handleEntrada === HANDLE_ENTRADA_TOPO) {
    meio.push(...meioEntreFormas(a, b, s1, t1));
  } else if (saidaHorizontal && entradaHorizontal) {
    if (t1.x >= s1.x) {
      const mx = (s1.x + t1.x) / 2;
      meio.push({ x: mx, y: s1.y }, { x: mx, y: t1.y });
    } else {
      // Volta para trás (ex.: retrabalho): passa por baixo dos dois elementos.
      const desvio = Math.max(a.y + a.altura, b.y + b.altura) + TOCO * 1.5;
      meio.push({ x: s1.x, y: desvio }, { x: t1.x, y: desvio });
    }
  } else if (!saidaHorizontal && entradaHorizontal) {
    if (t1.x >= s1.x) meio.push({ x: s1.x, y: t1.y });
    else {
      const desvio = Math.max(s1.y, b.y + b.altura + TOCO);
      meio.push({ x: s1.x, y: desvio }, { x: t1.x, y: desvio });
    }
  } else if (saidaHorizontal && !entradaHorizontal) {
    meio.push({ x: t1.x, y: s1.y });
  } else {
    const my = (s1.y + t1.y) / 2;
    meio.push({ x: s1.x, y: my }, { x: t1.x, y: my });
  }
  const pts = [s.p, s1, ...meio, t1, t.p];
  // Remove pontos repetidos seguidos.
  return pts.filter((p, i) => i === 0 || p.x !== pts[i - 1].x || p.y !== pts[i - 1].y);
}

function meioDoTracado(pontos: Ponto[]): Ponto {
  const trechos = pontos.slice(1).map((fim, i) => {
    const inicio = pontos[i];
    return { inicio, fim, distancia: Math.abs(fim.x - inicio.x) + Math.abs(fim.y - inicio.y) };
  });
  let restante = trechos.reduce((total, trecho) => total + trecho.distancia, 0) / 2;
  for (const { inicio, fim, distancia } of trechos) {
    if (restante <= distancia) {
      const fracao = restante / distancia;
      return { x: inicio.x + (fim.x - inicio.x) * fracao, y: inicio.y + (fim.y - inicio.y) * fracao };
    }
    restante -= distancia;
  }
  return pontos[0];
}

export function layoutDesenho(cenario: Cenario, cargos: readonly Cargo[] = []) {
  if (cenario.nodes.length === 0) return { largura: 0, altura: 0, caixas: [] as Forma[], formas: [] as Forma[], ligacoes: [] as Ligacao[] };
  const brutas = cenario.nodes.map((n) => ({ n, ...tamanhoNo(n) }));
  const minX = Math.min(...brutas.map((b) => b.n.position.x));
  const minY = Math.min(...brutas.map((b) => b.n.position.y));
  const formas: Forma[] = brutas
    .map(({ n, largura, altura }) => {
      const tipo = tipoDoNo(n);
      const titulo = (tipo === "subprocesso" ? "⊞ " : "") + n.data.label;
      // Reteste de 23/12: os cards do relatório herdavam a altura medida no canvas (maior, por causa de selos e
      // linhas extras da tela) e ficavam altos e vazios no meio. Atividade e subprocesso usam a altura do conteúdo;
      // só uma altura escolhida pelo usuário (style.height) é mantida.
      const compacto = tipo === "etapa" || tipo === "subprocesso";
      const alturaEstilo = (n.style as { height?: unknown } | undefined)?.height;
      const alturaEscolhida = typeof alturaEstilo === "number" && alturaEstilo > 0 ? alturaEstilo : ALTURA_CAIXA;
      const tituloForma = layoutTituloAtividade(titulo, tipo === "decisao" ? largura * 0.8 : largura, compacto ? alturaEscolhida : altura);
      const alturaTitulo = tipo === "etapa" || tipo === "subprocesso"
        ? tituloForma.altura
        : Math.max(altura, tituloForma.linhas.length * (tipo === "decisao" ? 24 : PASSO_TITULO) + 16);
      return {
        id: n.id,
        tipo,
        x: n.position.x - minX + MARGEM,
        y: n.position.y - minY + MARGEM,
        largura,
        altura: alturaTitulo,
        node: n,
        tituloForma,
      };
    })
    // Raias ficam atrás de tudo.
    .sort((a, b) => Number(b.tipo === "raia") - Number(a.tipo === "raia"));
  const porId = new Map(formas.map((f) => [f.id, f]));
  const passagens = passagensPorAresta(cenario, cargos);

  const ligacoes: Ligacao[] = [];
  let maxX = Math.max(...formas.map((f) => f.x + f.largura));
  let maxY = Math.max(...formas.map((f) => f.y + f.altura));
  for (const e of cenario.edges) {
    const a = porId.get(e.source);
    const b = porId.get(e.target);
    if (!a || !b) continue;
    const pts = rotaOrtogonal(a, b, e.sourceHandle, e.targetHandle);
    for (const p of pts) {
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
    const [p0, p1] = pts;
    const rotulo = rotuloPassagem(e.data?.rotulo, passagens.get(e.id));
    const posicaoRotulo = rotulo.soIcone ? meioDoTracado(pts) : {
      x: p1.x + (p1.x === p0.x ? 6 : 2),
      y: p1.y + (p1.y === p0.y ? -6 : 4),
    };
    ligacoes.push({
      id: e.id,
      d: "M " + pts.map((p) => `${p.x} ${p.y}`).join(" L "),
      rotulo,
      retorno: e.data?.tipo === "retorno",
      rx: posicaoRotulo.x,
      ry: posicaoRotulo.y,
    });
  }
  return { largura: maxX + MARGEM, altura: maxY + MARGEM, caixas: formas, formas, ligacoes };
}
