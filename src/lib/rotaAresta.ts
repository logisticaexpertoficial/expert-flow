// Reteste de 23/12: as ligações em degrau (smoothstep) passavam por cima de outros cards, e o rótulo
// de um retorno ("SIM") caía em cima do card "Lançar". Aqui fica o traçado ortogonal que desvia dos cards
// e escolhe um lugar livre para o rótulo. Funções puras: o componente da aresta só mede e desenha.

export type Ponto = { x: number; y: number };
export type Caixa = { left: number; top: number; right: number; bottom: number };
export type Lado = "left" | "right" | "top" | "bottom";

/** Trecho reto que sai do ponto de conexão antes da primeira curva (px do desenho). */
export const SAIDA = 20;
/** Distância mínima entre a linha e um card que ela contorna. */
const FOLGA = 16;
/** Folga usada só para detectar que a linha encosta num card. */
const TOQUE = 4;
/** Menor distância aceita entre trechos paralelos de ligações sem origem nem destino em comum. */
export const SEPARACAO_MINIMA = 8;
/** Distância procurada ao abrir uma faixa nova ao lado de um trecho já ocupado. */
const SEPARACAO = 12;

export type Trecho = readonly [Ponto, Ponto];

/**
 * Quantos pares (trecho da linha, trecho ocupado) correm paralelos a menos de SEPARACAO_MINIMA um do outro.
 * Pontas quase encostadas na mesma faixa também contam: na tela parecem uma linha só.
 */
export function conflitos(pontos: Ponto[], ocupados: readonly Trecho[]): number {
  let total = 0;
  for (let i = 1; i < pontos.length; i++) {
    const a = pontos[i - 1], b = pontos[i];
    const deitado = a.y === b.y;
    const eixo = deitado ? "x" : "y", faixa = deitado ? "y" : "x";
    for (const [c, d] of ocupados) {
      if ((c.y === d.y) !== deitado || Math.abs(a[faixa] - c[faixa]) >= SEPARACAO_MINIMA) continue;
      const comum = Math.min(Math.max(a[eixo], b[eixo]), Math.max(c[eixo], d[eixo])) - Math.max(Math.min(a[eixo], b[eixo]), Math.min(c[eixo], d[eixo]));
      if (comum > -SEPARACAO_MINIMA) total++;
    }
  }
  return total;
}

const DIRECAO: Record<Lado, Ponto> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  top: { x: 0, y: -1 },
  bottom: { x: 0, y: 1 },
};

function cortaCaixa(a: Ponto, b: Ponto, c: Caixa, folga = TOQUE): boolean {
  const left = c.left - folga, right = c.right + folga, top = c.top - folga, bottom = c.bottom + folga;
  if (a.y === b.y) {
    const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x);
    return a.y > top && a.y < bottom && x2 > left && x1 < right;
  }
  const y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
  return a.x > left && a.x < right && y2 > top && y1 < bottom;
}

/** O ponto de conexão trazido para a borda do card, no mesmo lado. */
function naBorda(p: Ponto, lado: Lado, c: Caixa): Ponto {
  return lado === "left" || lado === "right" ? { x: c[lado], y: p.y } : { x: p.x, y: c[lado] };
}

/** Produto escalar de a→p com p→b: positivo segue no mesmo sentido; negativo é meia-volta. */
const sentido = (a: Ponto, p: Ponto, b: Ponto) => (p.x - a.x) * (b.x - p.x) + (p.y - a.y) * (b.y - p.y);

/** Quantas vezes a linha dá meia-volta sobre si mesma. */
const voltas = (pontos: Ponto[]) =>
  pontos.filter((p, i) => i > 0 && i < pontos.length - 1 && sentido(pontos[i - 1], p, pontos[i + 1]) < 0).length;

/**
 * Junta pontos repetidos e retira os do meio de trechos retos que seguem no mesmo sentido.
 * Se a linha inverte o sentido (volta sobre si mesma), o ponto fica: sem ele o trecho de ida sumiria da conta.
 */
export function limparPontos(pontos: Ponto[]): Ponto[] {
  const unicos = pontos.filter((p, i) => i === 0 || p.x !== pontos[i - 1].x || p.y !== pontos[i - 1].y);
  return unicos.filter((p, i) => {
    if (i === 0 || i === unicos.length - 1) return true;
    const a = unicos[i - 1], b = unicos[i + 1];
    const reto = (a.x === p.x && p.x === b.x) || (a.y === p.y && p.y === b.y);
    return !(reto && sentido(a, p, b) > 0);
  });
}

function comprimento(pontos: Ponto[]) {
  let total = 0;
  for (let i = 1; i < pontos.length; i++) total += Math.abs(pontos[i].x - pontos[i - 1].x) + Math.abs(pontos[i].y - pontos[i - 1].y);
  return total;
}

/**
 * Quantos cards a linha atravessa, em todos os trechos. Nos cards de origem e destino só conta entrar no
 * interior (folga 0): sair da alça ou chegar nela, encostando na borda, é permitido.
 */
export function colisoes(pontos: Ponto[], obstaculos: Caixa[], origem?: Caixa, destino?: Caixa): number {
  let total = 0;
  for (let i = 0; i < pontos.length - 1; i++) {
    const a = pontos[i], b = pontos[i + 1];
    for (const c of obstaculos) if (cortaCaixa(a, b, c)) total++;
    if (origem && cortaCaixa(a, b, origem, 0)) total++;
    if (destino && cortaCaixa(a, b, destino, 0)) total++;
  }
  return total;
}

/**
 * Traçado ortogonal de `origem` (saindo pelo lado `ladoOrigem`) até `destino` (entrando pelo lado `ladoDestino`)
 * que evita os `obstaculos`. Testa degraus com uma coluna vertical (H-V-H) e com uma faixa horizontal (V-H-V)
 * em vários lugares (meio do caminho e rente a cada card) e fica com o que cruza menos cards, depois o mais curto.
 */
export function rotaOrtogonal(
  origem: Ponto, ladoOrigem: Lado, destino: Ponto, ladoDestino: Lado,
  obstaculos: Caixa[], caixaOrigem?: Caixa, caixaDestino?: Caixa, ocupados: readonly Trecho[] = [],
): Ponto[] {
  const ds = DIRECAO[ladoOrigem], dt = DIRECAO[ladoDestino];
  // Alças de frente uma para a outra e muito próximas: o trecho reto usa meio vão, senão entraria nos cards.
  // Se as alças (que ficam fora dos cards) já se cruzaram, a linha vai de borda a borda dos cards.
  const deFrente = ds.x === -dt.x && ds.y === -dt.y;
  const distancia = (a: Ponto, b: Ponto) => (b.x - a.x) * ds.x + (b.y - a.y) * ds.y;
  if (deFrente && caixaOrigem && caixaDestino && distancia(origem, destino) < TOQUE) {
    const o = naBorda(origem, ladoOrigem, caixaOrigem), d = naBorda(destino, ladoDestino, caixaDestino);
    if (distancia(o, d) > 0) { origem = o; destino = d; }
  }
  const vao = distancia(origem, destino);
  const saida = deFrente && vao > 0 && vao < 2 * SAIDA ? vao / 2 : SAIDA;
  const s1 = { x: origem.x + ds.x * saida, y: origem.y + ds.y * saida };
  const t1 = { x: destino.x + dt.x * saida, y: destino.y + dt.y * saida };
  const todas = [...obstaculos, ...(caixaOrigem ? [caixaOrigem] : []), ...(caixaDestino ? [caixaDestino] : [])];
  const meioX = (s1.x + t1.x) / 2, meioY = (s1.y + t1.y) / 2;
  const colunas = new Set([meioX, s1.x, t1.x]);
  const faixas = new Set([meioY, s1.y, t1.y]);
  for (const c of todas) {
    colunas.add(c.left - FOLGA); colunas.add(c.right + FOLGA);
    faixas.add(c.top - FOLGA); faixas.add(c.bottom + FOLGA);
  }
  let melhor: { pontos: Ponto[]; nota: number } | null = null;
  let evitar: readonly Trecho[] = [];
  const avaliar = (meio: Ponto[], desvio: number) => {
    const pontos = limparPontos([origem, s1, ...meio, t1, destino]);
    const curvas = pontos.length - 2;
    // Cruzar card é proibido na prática; passar rente (a menos de FOLGA) só se não houver jeito melhor.
    const rentes = colisoes(pontos.slice(1, -1), obstaculos.map((c) => ({ left: c.left - FOLGA + TOQUE + 1, top: c.top - FOLGA + TOQUE + 1, right: c.right + FOLGA - TOQUE - 1, bottom: c.bottom + FOLGA - TOQUE - 1 })));
    const nota = colisoes(pontos, obstaculos, caixaOrigem, caixaDestino) * 10000 + rentes * 400 + comprimento(pontos) + curvas * 30 + voltas(pontos) * 200 + conflitos(pontos, evitar) * 3000 + desvio * 0.01;
    if (!melhor || nota < melhor.nota) melhor = { pontos, nota };
  };
  for (const x of colunas) avaliar([{ x, y: s1.y }, { x, y: t1.y }], Math.abs(x - meioX));
  const testarTodas = () => {
    for (const x of colunas) avaliar([{ x, y: s1.y }, { x, y: t1.y }], Math.abs(x - meioX));
    for (const y of faixas) avaliar([{ x: s1.x, y }, { x: t1.x, y }], Math.abs(y - meioY));
  };
  testarTodas();
  // O traçado sem vizinhas é o preferido: só muda quando corre em cima de outra ligação.
  const base = melhor!.pontos;
  if (!conflitos(base, ocupados)) return base;
  evitar = ocupados;
  melhor = null;
  for (const [a, b] of ocupados) {
    for (const d of [-SEPARACAO, SEPARACAO]) {
      if (a.y === b.y) faixas.add(a.y + d);
      else colunas.add(a.x + d);
    }
  }
  testarTodas();
  // Ainda em cima: o conflito é num trecho preso à saída ou à chegada. Testa colunas próprias nas duas pontas.
  if (conflitos(melhor!.pontos, ocupados)) {
    const vizinhas = (x: number) => [x, x - SEPARACAO, x + SEPARACAO, x - 2 * SEPARACAO, x + 2 * SEPARACAO];
    for (const xa of vizinhas(s1.x)) for (const xb of vizinhas(t1.x)) for (const y of faixas) {
      avaliar([{ x: xa, y: s1.y }, { x: xa, y }, { x: xb, y }, { x: xb, y: t1.y }], Math.abs(y - meioY));
    }
  }
  return melhor!.pontos;
}

export type PedidoRota = {
  id: string; source: string; target: string; retorno?: boolean;
  origem: Ponto; ladoOrigem: Lado; destino: Ponto; ladoDestino: Lado;
};

/**
 * Traça todas as ligações numa ordem fixa (avanços primeiro, retornos depois). Cada uma se afasta das já
 * traçadas que não têm a mesma origem nem o mesmo destino; as que compartilham uma ponta podem seguir juntas.
 */
export function rotasDoFluxo(pedidos: readonly PedidoRota[], cards: ReadonlyMap<string, Caixa>): Map<string, Ponto[]> {
  const rotas = new Map<string, Ponto[]>();
  const feitas: { source: string; target: string; trechos: Trecho[] }[] = [];
  const todos = [...cards];
  for (const p of [...pedidos].sort((a, b) => Number(!!a.retorno) - Number(!!b.retorno))) {
    const outros = obstaculosProximos(todos.filter(([id]) => id !== p.source && id !== p.target).map(([, c]) => c), p.origem, p.destino);
    const ocupados = feitas.filter((f) => f.source !== p.source && f.target !== p.target).flatMap((f) => f.trechos);
    const pontos = rotaOrtogonal(p.origem, p.ladoOrigem, p.destino, p.ladoDestino, outros, cards.get(p.source), cards.get(p.target), ocupados);
    rotas.set(p.id, pontos);
    feitas.push({ source: p.source, target: p.target, trechos: pontos.slice(1).map((b, i) => [pontos[i], b] as const) });
  }
  return rotas;
}

/** Caminho SVG com cantos arredondados (raio limitado à metade do trecho mais curto da curva). */
export function caminhoArredondado(pontos: Ponto[], raio: number): string {
  if (pontos.length < 2) return "";
  let d = `M ${pontos[0].x},${pontos[0].y}`;
  for (let i = 1; i < pontos.length - 1; i++) {
    const a = pontos[i - 1], p = pontos[i], b = pontos[i + 1];
    const r = Math.min(raio, Math.abs(p.x - a.x + p.y - a.y) / 2, Math.abs(b.x - p.x + b.y - p.y) / 2);
    const antes = { x: p.x - Math.sign(p.x - a.x) * r, y: p.y - Math.sign(p.y - a.y) * r };
    const depois = { x: p.x + Math.sign(b.x - p.x) * r, y: p.y + Math.sign(b.y - p.y) * r };
    d += ` L ${antes.x},${antes.y} Q ${p.x},${p.y} ${depois.x},${depois.y}`;
  }
  const fim = pontos[pontos.length - 1];
  return `${d} L ${fim.x},${fim.y}`;
}

/**
 * Onde pôr o rótulo: no meio do trecho mais longo em que a caixa do rótulo não encosta em nenhum card
 * (horizontais primeiro). Sem trecho livre, volta para o meio do trecho mais longo.
 */
export function posicaoRotulo(pontos: Ponto[], cards: Caixa[], largura: number, altura: number): Ponto {
  const trechos = pontos.slice(1).map((b, i) => {
    const a = pontos[i];
    return { a, b, tamanho: Math.abs(b.x - a.x) + Math.abs(b.y - a.y), horizontal: a.y === b.y };
  });
  const ordem = [...trechos].sort((m, n) => Number(n.horizontal) - Number(m.horizontal) || n.tamanho - m.tamanho);
  const livre = ordem.find(({ a, b, tamanho }) => {
    if (tamanho < 8) return false;
    const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const caixa = { left: c.x - largura / 2, right: c.x + largura / 2, top: c.y - altura / 2, bottom: c.y + altura / 2 };
    return !cards.some((k) => caixa.left < k.right && caixa.right > k.left && caixa.top < k.bottom && caixa.bottom > k.top);
  });
  const escolhido = livre ?? [...trechos].sort((m, n) => n.tamanho - m.tamanho)[0];
  return { x: (escolhido.a.x + escolhido.b.x) / 2, y: (escolhido.a.y + escolhido.b.y) / 2 };
}

/** Só os cards perto da linha entram na conta (o desenho pode ter centenas). */
export function obstaculosProximos(cards: Caixa[], a: Ponto, b: Ponto, margem = 320, limite = 40): Caixa[] {
  const left = Math.min(a.x, b.x) - margem, right = Math.max(a.x, b.x) + margem;
  const top = Math.min(a.y, b.y) - margem, bottom = Math.max(a.y, b.y) + margem;
  const perto = cards.filter((c) => c.right > left && c.left < right && c.bottom > top && c.top < bottom);
  if (perto.length <= limite) return perto;
  // Desenho muito cheio: fica com os mais próximos da linha reta entre as pontas (a conta roda a cada arrasto).
  const meio = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const dist = (c: Caixa) => Math.abs((c.left + c.right) / 2 - meio.x) + Math.abs((c.top + c.bottom) / 2 - meio.y);
  return perto.sort((m, n) => dist(m) - dist(n)).slice(0, limite);
}
