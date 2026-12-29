import { HANDLE_DECISAO_NAO, HANDLE_ENTRADA_TOPO, HANDLE_SAIDA_BAIXO, tamanhoNo, tipoDoNo } from "./elementos.ts";
import { passagensPorAresta, rotuloPassagem } from "./handoffs.ts";
import { colisoes, conflitos, obstaculosProximos, rotaOrtogonal as rotaSeparada, trechosProximos, type Caixa, type Lado } from "./rotaAresta.ts";
import { t as tr } from "./i18n/index.ts";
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

/**
 * Cargo no card sem corte: uma linha a 11 px, depois a 9,5 px, depois duas linhas.
 * Só um nome que não caiba nem em duas linhas termina em reticências.
 */
export function linhasCargo(nome: string, largura: number): { linhas: string[]; fonte: number } {
  const fonte = larguraTexto(nome, 11) <= largura ? 11 : 9.5;
  if (larguraTexto(nome, fonte) <= largura) return { linhas: [nome], fonte };
  const linhas = quebrarTitulo(nome, largura / fonte);
  return { linhas: linhas.length > 2 ? [linhas[0], linhas[1].slice(0, -1) + "…"] : linhas, fonte };
}

/** Altura a mais no card quando o cargo ocupa duas linhas e há valor em R$ embaixo dele. */
export const FOLGA_CARGO_VALOR = 10;

/** Largura livre para o cargo: o card menos as margens e os logos, que dividem a mesma linha. */
export function larguraCargo(larguraCard: number, sistemas: number): number {
  const logos = Math.min(sistemas, 3) * 22 + (sistemas > 3 ? 30 : 0);
  return larguraCard - 2 * RECUO_TITULO - (logos ? logos + 4 : 0);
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

export type Limites = { x: number; y: number; largura: number; altura: number };

function larguraTexto(texto: string, fonte: number) {
  return Math.ceil(Array.from(grafemas.segment(texto)).reduce((soma, g) => soma + larguraGrafema(g.segment), 0) * fonte);
}

export type Forma = {
  legenda?: Limites;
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
  origemId: string;
  destinoId: string;
  id: string;
  d: string;
  rotulo: ReturnType<typeof rotuloPassagem>;
  retorno: boolean;
  /** O ícone fica no meio do traçado e os textos ficam perto da saída. */
  rx: number;
  ry: number;
};

export function limitesRotulo({ rx, ry, rotulo }: Ligacao): Limites {
  const largura = larguraTexto(rotulo.texto, 11);
  return { x: rx - (rotulo.soIcone ? largura / 2 : 0) - 3, y: ry - 15, largura: largura + 6, altura: 26 };
}

type Ponto = { x: number; y: number };

/** Ponto de saída/entrada conforme o "handle" usado no canvas. */
function ancora(f: Forma, handle: string | null | undefined, papel: "saida" | "entrada"): { p: Ponto; dir: Ponto } {
  const cx = f.x + f.largura / 2;
  const cy = f.y + f.altura / 2;
  if (handle === HANDLE_DECISAO_NAO || handle === HANDLE_SAIDA_BAIXO) return { p: { x: cx, y: f.y + f.altura }, dir: { x: 0, y: 1 } };
  if (handle === HANDLE_ENTRADA_TOPO) return { p: { x: cx, y: f.y }, dir: { x: 0, y: papel === "entrada" ? 1 : -1 } };
  return papel === "saida" ? { p: { x: f.x + f.largura, y: cy }, dir: { x: 1, y: 0 } } : { p: { x: f.x, y: cy }, dir: { x: 1, y: 0 } };
}

function cruzaForma(p: Ponto, q: Ponto, f: Limites): boolean {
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

/** Verdadeiro se os dois traçados ortogonais se cruzam, se encostam ou correm um sobre o outro. */
export function tracadosSeCruzam(a: Ponto[], b: Ponto[]): boolean {
  const faixa = (p: number, q: number, r: number, s: number) => Math.max(p, q) >= Math.min(r, s) && Math.max(r, s) >= Math.min(p, q);
  return a.slice(1).some((q, i) => b.slice(1).some((s, j) => faixa(a[i].x, q.x, b[j].x, s.x) && faixa(a[i].y, q.y, b[j].y, s.y)));
}

/**
 * Volta para trás quando o traçado por baixo cortaria a chegada do card de origem (ex.: o ramo SIM):
 * sobe (ou desce) pelo lado de fora e corre junto ao destino, por um corredor livre de formas e dessas chegadas.
 */
function voltaPorFora(a: Forma, b: Forma, chegadas: Ponto[][], formas: readonly Forma[]): Ponto[] | null {
  const s = ancora(a, null, "saida").p, t = ancora(b, null, "entrada").p;
  const faixas = [
    a.y - (b.y + b.altura) > TOCO ? b.y + b.altura + TOCO : null,
    b.y - (a.y + a.altura) > TOCO ? b.y - TOCO : null,
  ].filter((y): y is number => y !== null);
  for (const y of faixas) {
    for (const x of [t.x - TOCO, t.x - TOCO / 2]) {
      const pontos = [s, { x: s.x + TOCO, y: s.y }, { x: s.x + TOCO, y }, { x, y }, { x, y: t.y }, t];
      const livre = !chegadas.some((c) => tracadosSeCruzam(pontos, c)) &&
        !formas.some((f) => f.tipo !== "raia" && pontos.slice(1).some((q, i) => cruzaForma(pontos[i], q, f)));
      if (livre) return pontos;
    }
  }
  return null;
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

/** Até onde, em volta da linha, formas e trechos entram no retraçado. */
const VIZINHANCA = 160;

type Rota = { a: Forma; b: Forma; pts: Ponto[]; saida?: string | null; entrada?: string | null };

const caixaDaForma = (f: Forma): Caixa => ({ left: f.x, top: f.y, right: f.x + f.largura, bottom: f.y + f.altura });
const ladoDe = (dir: Ponto, papel: "saida" | "entrada"): Lado =>
  dir.x ? (papel === "saida" ? "right" : "left") : papel === "saida" ? "bottom" : "top";

/**
 * Mesma regra do canvas: ligações sem origem nem destino em comum não correm coladas. Só quem está perto de
 * outra é retraçado (pelo roteador do canvas), e a troca só vale se afasta sem atravessar nenhuma forma.
 */
function separarRotas(rotas: Rota[], formas: readonly Forma[]) {
  const solidas = formas.filter((f) => f.tipo !== "raia");
  // Segunda volta: quem foi retraçado muda o que estava livre para os anteriores.
  for (let volta = 0; volta < 2; volta++) {
    for (const r of rotas) {
      const alheias = rotas.filter((o) => o.a !== r.a && o.b !== r.b);
      const cruzamentos = (pts: Ponto[]) => alheias.filter((o) => tracadosSeCruzam(pts, o.pts)).length;
      const ocupados = alheias
        .flatMap((o) => o.pts.slice(1).map((q, i) => [o.pts[i], q] as const));
      const antes = conflitos(r.pts, ocupados);
      if (!antes) continue;
      const s = ancora(r.a, r.saida, "saida"), t = ancora(r.b, r.entrada, "entrada");
      const outras = solidas.filter((f) => f !== r.a && f !== r.b).map(caixaDaForma);
      const origem = caixaDaForma(r.a), destino = caixaDaForma(r.b);
      // O roteador só recebe a vizinhança da linha atual (o custo dele cresce rápido com o total do desenho);
      // a conferência abaixo continua valendo contra todas as formas e ligações.
      const xs = r.pts.map((p) => p.x), ys = r.pts.map((p) => p.y);
      const de = { x: Math.min(...xs), y: Math.min(...ys) }, ate = { x: Math.max(...xs), y: Math.max(...ys) };
      const nova = rotaSeparada(s.p, ladoDe(s.dir, "saida"), t.p, ladoDe(t.dir, "entrada"),
        obstaculosProximos(outras, de, ate, VIZINHANCA), origem, destino, trechosProximos(ocupados, r.pts, VIZINHANCA));
      if (conflitos(nova, ocupados) < antes && cruzamentos(nova) <= cruzamentos(r.pts) && !colisoes(nova, outras, origem, destino)) r.pts = nova;
    }
  }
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

/** Posições possíveis da legenda de um evento, da preferida para a menos desejada. */
function posicoesLegenda(f: Forma, { largura, altura }: Limites): Ponto[] {
  const cx = f.x + f.largura / 2;
  const cy = f.y + f.altura / 2;
  // Embaixo, acima, à direita e à esquerda do círculo.
  const centradas = (folga: number): Ponto[] => [
    { x: cx - largura / 2, y: f.y + f.altura + folga },
    { x: cx - largura / 2, y: f.y - folga - altura },
    { x: f.x + f.largura + folga, y: cy - altura / 2 },
    { x: f.x - folga - largura, y: cy - altura / 2 },
  ];
  const deslocadas = (folga: number): Ponto[] => [
    ...[f.y + f.altura + folga, f.y - folga - altura].flatMap((y) => [{ x: cx + 6, y }, { x: cx - 6 - largura, y }]),
    ...[f.x + f.largura + folga, f.x - folga - largura].flatMap((x) => [{ x, y: cy + 6 }, { x, y: cy - 6 - altura }]),
  ];
  // Se nada couber junto ao círculo (conectores muito próximos), afasta a legenda aos poucos.
  return [...centradas(5), ...deslocadas(5), ...[23, 41, 59].flatMap((folga) => [...centradas(folga), ...deslocadas(folga)])];
}

/** Coloca cada legenda de início/fim onde não cruze conector, outra forma nem outra legenda. */
function posicionarLegendas(formas: Forma[], rotas: Ponto[][]) {
  // A raia é um fundo: a legenda pode ficar dentro dela.
  const obstaculos = formas.filter((f) => f.tipo !== "raia");
  const prontas: Limites[] = [];
  const sobrepoe = (a: Limites, b: Limites) =>
    a.x < b.x + b.largura && a.x + a.largura > b.x && a.y < b.y + b.altura && a.y + a.altura > b.y;
  for (const f of formas) {
    const legenda = f.legenda;
    if (!legenda) continue;
    const livre = posicoesLegenda(f, legenda).find((p) => {
      const caixa = { ...legenda, ...p };
      return !obstaculos.some((o) => o !== f && sobrepoe(caixa, o)) &&
        !prontas.some((o) => sobrepoe(caixa, o)) &&
        !rotas.some((pts) => pts.slice(1).some((q, i) => cruzaForma(pts[i], q, caixa)));
    });
    // Sem nenhuma posição livre, mantém a padrão.
    if (livre) Object.assign(legenda, livre);
    prontas.push(legenda);
  }
}

export function layoutDesenho(cenario: Cenario, cargos: readonly Cargo[] = [], comCustos = true) {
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
      const evento = tipo === "inicio" || tipo === "fim";
      const larguraTitulo = evento ? 176 : tipo === "decisao" ? largura * 0.8 : largura;
      const tituloForma = layoutTituloAtividade(titulo, larguraTitulo, compacto ? alturaEscolhida : altura);
      const x = n.position.x - minX + MARGEM;
      const y = n.position.y - minY + MARGEM;
      // A legenda não desloca as âncoras do círculo.
      const larguraLegenda = evento ? Math.max(...tituloForma.linhas.map(l => larguraTexto(l, tituloForma.fonte))) : 0;
      const alturaLegenda = tituloForma.linhas.length * PASSO_TITULO;
      // Posição padrão (embaixo do círculo); a definitiva sai depois de traçar os conectores.
      const legenda = evento ? {
        x: x + (largura - larguraLegenda) / 2,
        y: y + altura + 5,
        largura: larguraLegenda, altura: alturaLegenda,
      } : undefined;
      const cargoEmDuasLinhas = comCustos && tipo === "etapa" && linhasCargo(
        cargos.find((c) => c.id === n.data.cargoId)?.nome ?? tr("card.semCargo"),
        larguraCargo(largura, new Set(n.data.sistemaIds ?? []).size),
      ).linhas.length > 1;
      const alturaTitulo = tipo === "etapa" || tipo === "subprocesso"
        ? tituloForma.altura + (cargoEmDuasLinhas ? FOLGA_CARGO_VALOR : 0)
        : Math.max(altura, tituloForma.linhas.length * (tipo === "decisao" ? 24 : PASSO_TITULO) + 16);
      return {
        id: n.id,
        tipo,
        x, y, legenda,
        largura,
        altura: evento ? altura : alturaTitulo,
        node: n,
        tituloForma,
      };
    })
    // Raias ficam atrás de tudo.
    .sort((a, b) => Number(b.tipo === "raia") - Number(a.tipo === "raia"));
  // As rotas vêm antes das legendas. Elas dependem só de posições relativas, então o recuo abaixo apenas as translada.
  const semRecuo = new Map(formas.map((f) => [f.id, f]));
  const rotas = cenario.edges.flatMap((e) => {
    const a = semRecuo.get(e.source);
    const b = semRecuo.get(e.target);
    return a && b ? [{ e, a, b, saida: e.sourceHandle, entrada: e.targetHandle, pts: rotaOrtogonal(a, b, e.sourceHandle, e.targetHandle) }] : [];
  });
  for (const r of rotas) {
    const padrao = [r.e.sourceHandle, r.e.targetHandle].every((h) => h !== HANDLE_DECISAO_NAO && h !== HANDLE_SAIDA_BAIXO && h !== HANDLE_ENTRADA_TOPO);
    if (!padrao || r.b.x >= r.a.x + r.a.largura) continue;
    const chegadas = rotas.filter((o) => o !== r && o.b === r.a).map((o) => o.pts);
    if (chegadas.some((c) => tracadosSeCruzam(r.pts, c))) r.pts = voltaPorFora(r.a, r.b, chegadas, formas) ?? r.pts;
  }
  separarRotas(rotas, formas);
  posicionarLegendas(formas, rotas.map((r) => r.pts));
  const recuo = MARGEM - Math.min(MARGEM, ...formas.map(f => f.legenda?.x ?? f.x));
  const recuoTopo = MARGEM - Math.min(MARGEM, ...formas.map(f => f.legenda?.y ?? f.y));
  for (const f of formas) {
    f.x += recuo;
    f.y += recuoTopo;
    if (f.legenda) {
      f.legenda.x += recuo;
      f.legenda.y += recuoTopo;
    }
  }
  const passagens = passagensPorAresta(cenario, cargos);

  const ligacoes: Ligacao[] = [];
  let maxX = Math.max(...formas.map((f) => f.x + f.largura));
  let maxY = Math.max(...formas.map((f) => f.y + f.altura));
  function incluir(caixa: Limites) {
    maxX = Math.max(maxX, caixa.x + caixa.largura);
    maxY = Math.max(maxY, caixa.y + caixa.altura);
  }
  for (const f of formas) if (f.legenda) incluir(f.legenda);
  for (const { e, a, b, pts: brutos } of rotas) {
    const pts = brutos.map((p) => ({ x: p.x + recuo, y: p.y + recuoTopo }));
    for (const p of pts) {
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
    // O rótulo ancora a no máximo TOCO da saída: a linha retraçada pode não ter o ponto intermediário ali.
    const [p0, canto] = pts;
    const dist = Math.abs(canto.x - p0.x) + Math.abs(canto.y - p0.y);
    const f = dist > 0 ? Math.min(1, TOCO / dist) : 1;
    const p1 = { x: p0.x + (canto.x - p0.x) * f, y: p0.y + (canto.y - p0.y) * f };
    const rotulo = rotuloPassagem(e.data?.rotulo, passagens.get(e.id));
    const posicaoRotulo = rotulo.soIcone ? meioDoTracado(pts) : {
      x: p1.x + (p1.x === p0.x ? 6 : 2),
      y: p1.y + (p1.y === p0.y ? -6 : 4),
    };
    const ligacao = {
      id: e.id, origemId: a.id, destinoId: b.id,
      d: "M " + pts.map((p) => `${p.x} ${p.y}`).join(" L "),
      rotulo,
      retorno: e.data?.tipo === "retorno",
      rx: posicaoRotulo.x,
      ry: posicaoRotulo.y,
    };
    if (rotulo.texto) incluir(limitesRotulo(ligacao));
    ligacoes.push(ligacao);
  }
  return { largura: maxX + MARGEM, altura: maxY + MARGEM, caixas: formas, formas, ligacoes };
}
