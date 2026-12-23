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

/** Junta pontos repetidos e retira os do meio de trechos retos. */
export function limparPontos(pontos: Ponto[]): Ponto[] {
  const unicos = pontos.filter((p, i) => i === 0 || p.x !== pontos[i - 1].x || p.y !== pontos[i - 1].y);
  return unicos.filter((p, i) => {
    if (i === 0 || i === unicos.length - 1) return true;
    const a = unicos[i - 1], b = unicos[i + 1];
    return !((a.x === p.x && p.x === b.x) || (a.y === p.y && p.y === b.y));
  });
}

function comprimento(pontos: Ponto[]) {
  let total = 0;
  for (let i = 1; i < pontos.length; i++) total += Math.abs(pontos[i].x - pontos[i - 1].x) + Math.abs(pontos[i].y - pontos[i - 1].y);
  return total;
}

/** Quantos cards a linha atravessa. O trecho de saída e o de chegada não contam contra os próprios cards. */
export function colisoes(pontos: Ponto[], obstaculos: Caixa[], origem?: Caixa, destino?: Caixa): number {
  let total = 0;
  const n = pontos.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pontos[i], b = pontos[i + 1];
    for (const c of obstaculos) if (cortaCaixa(a, b, c)) total++;
    if (origem && i > 0 && cortaCaixa(a, b, origem, 0)) total++;
    if (destino && i < n - 1 && cortaCaixa(a, b, destino, 0)) total++;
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
  obstaculos: Caixa[], caixaOrigem?: Caixa, caixaDestino?: Caixa,
): Ponto[] {
  const ds = DIRECAO[ladoOrigem], dt = DIRECAO[ladoDestino];
  const s1 = { x: origem.x + ds.x * SAIDA, y: origem.y + ds.y * SAIDA };
  const t1 = { x: destino.x + dt.x * SAIDA, y: destino.y + dt.y * SAIDA };
  const todas = [...obstaculos, ...(caixaOrigem ? [caixaOrigem] : []), ...(caixaDestino ? [caixaDestino] : [])];
  const meioX = (s1.x + t1.x) / 2, meioY = (s1.y + t1.y) / 2;
  const colunas = new Set([meioX, s1.x, t1.x]);
  const faixas = new Set([meioY, s1.y, t1.y]);
  for (const c of todas) {
    colunas.add(c.left - FOLGA); colunas.add(c.right + FOLGA);
    faixas.add(c.top - FOLGA); faixas.add(c.bottom + FOLGA);
  }
  let melhor: { pontos: Ponto[]; nota: number } | null = null;
  const avaliar = (meio: Ponto[], desvio: number) => {
    const pontos = limparPontos([origem, s1, ...meio, t1, destino]);
    const curvas = pontos.length - 2;
    // Cruzar card é proibido na prática; passar rente (a menos de FOLGA) só se não houver jeito melhor.
    const rentes = colisoes(pontos.slice(1, -1), obstaculos.map((c) => ({ left: c.left - FOLGA + TOQUE + 1, top: c.top - FOLGA + TOQUE + 1, right: c.right + FOLGA - TOQUE - 1, bottom: c.bottom + FOLGA - TOQUE - 1 })));
    const nota = colisoes(pontos, obstaculos, caixaOrigem, caixaDestino) * 10000 + rentes * 400 + comprimento(pontos) + curvas * 30 + desvio * 0.01;
    if (!melhor || nota < melhor.nota) melhor = { pontos, nota };
  };
  for (const x of colunas) avaliar([{ x, y: s1.y }, { x, y: t1.y }], Math.abs(x - meioX));
  for (const y of faixas) avaliar([{ x: s1.x, y }, { x: t1.x, y }], Math.abs(y - meioY));
  return melhor!.pontos;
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
