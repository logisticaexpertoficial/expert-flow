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
/**
 * Menor distância (unidades do desenho) entre ligações sem origem nem destino em comum, contando cantos.
 * 24 unidades dão mais de 8 px na tela no enquadramento de 1280 px.
 */
export const SEPARACAO_MINIMA = 24;
/** Distância procurada ao abrir uma faixa nova ao lado de um trecho já ocupado. */
const SEPARACAO = 28;

export type Trecho = readonly [Ponto, Ponto];

/** Distância de um ponto a um trecho reto na horizontal ou na vertical. */
function ateTrecho(p: Ponto, a: Ponto, b: Ponto): number {
  const dx = Math.max(Math.min(a.x, b.x) - p.x, 0, p.x - Math.max(a.x, b.x));
  const dy = Math.max(Math.min(a.y, b.y) - p.y, 0, p.y - Math.max(a.y, b.y));
  return Math.hypot(dx, dy);
}

/**
 * Menor distância entre as pontas de um trecho e o outro trecho. Pega trechos paralelos, cantos próximos e
 * pontas quase encostadas; um cruzamento franco (as quatro pontas longe) não conta como proximidade.
 */
export function distanciaTrechos([a, b]: Trecho, [c, d]: Trecho): number {
  return Math.min(ateTrecho(a, c, d), ateTrecho(b, c, d), ateTrecho(c, a, b), ateTrecho(d, a, b));
}

/** Quantos pares (trecho da linha, trecho ocupado) ficam a menos de SEPARACAO_MINIMA um do outro. */
export function conflitos(pontos: Ponto[], ocupados: readonly Trecho[]): number {
  let total = 0;
  for (let i = 1; i < pontos.length; i++) {
    const trecho = [pontos[i - 1], pontos[i]] as const;
    for (const outro of ocupados) if (distanciaTrechos(trecho, outro) < SEPARACAO_MINIMA) total++;
  }
  return total;
}

/** Só os trechos ocupados perto da linha: a `margem` de algum trecho dela, os mais próximos primeiro até o `limite`. */
export function trechosProximos(ocupados: readonly Trecho[], linha: Ponto[], margem: number, limite = 60): Trecho[] {
  const daLinha = linha.slice(1).map((b, i) => [linha[i], b] as const);
  return ocupados
    .map((trecho) => ({ trecho, distancia: Math.min(...daLinha.map((t) => distanciaTrechos(t, trecho))) }))
    .filter((o) => o.distancia <= margem)
    .sort((m, n) => m.distancia - n.distancia)
    .slice(0, limite)
    .map((o) => o.trecho);
}

/** Largura máxima do nome fora do círculo ou do losango (a mesma da caixa de texto no canvas). */
const LARGURA_NOME_ELEMENTO = 140;

/**
 * Caixa do nome que fica fora da forma: em cima do losango de Decisão e embaixo do círculo de início/fim,
 * em até duas linhas. Entra no roteador como obstáculo, para nenhuma linha riscar o texto.
 */
export function caixaRotuloElemento(tipo: "decisao" | "inicio" | "fim", nome: string, forma: Caixa, fonte: number): Caixa {
  const medir = (texto: string) => texto.length * fonte * 0.56;
  const linhas: number[] = [];
  let linha = "";
  for (const palavra of nome.trim().split(/\s+/)) {
    const junto = linha ? `${linha} ${palavra}` : palavra;
    if (linha && medir(junto) > LARGURA_NOME_ELEMENTO) {
      linhas.push(medir(linha));
      linha = palavra;
    } else linha = junto;
  }
  linhas.push(medir(linha));
  const largura = Math.min(LARGURA_NOME_ELEMENTO, linhas.length > 2 ? LARGURA_NOME_ELEMENTO : Math.max(...linhas)) + 8;
  const altura = Math.min(2, linhas.length) * fonte * 1.375;
  const x = (forma.left + forma.right) / 2;
  const top = tipo === "decisao" ? forma.top - 4 - altura : forma.bottom + 6;
  return { left: x - largura / 2, right: x + largura / 2, top, bottom: top + altura };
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
export function rotasDoFluxo(pedidos: readonly PedidoRota[], cards: ReadonlyMap<string, Caixa>, rotulos: readonly Caixa[] = []): Map<string, Ponto[]> {
  const rotas = new Map<string, Ponto[]>();
  const todos = [...cards];
  const ordem = [...pedidos].sort((a, b) => Number(!!a.retorno) - Number(!!b.retorno));
  const semPontaComum = (a: PedidoRota, b: PedidoRota) => a.source !== b.source && a.target !== b.target;
  const ocupadosPara = (p: PedidoRota) => ordem.flatMap((o) => {
    const pontos = semPontaComum(o, p) ? rotas.get(o.id) : undefined;
    return pontos ? pontos.slice(1).map((b, i) => [pontos[i], b] as const) : [];
  });
  const tracar = (p: PedidoRota, ocupados: readonly Trecho[]) => {
    const outros = [...todos.filter(([id]) => id !== p.source && id !== p.target).map(([, c]) => c), ...rotulos];
    return rotaOrtogonal(p.origem, p.ladoOrigem, p.destino, p.ladoDestino, obstaculosProximos(outros, p.origem, p.destino), cards.get(p.source), cards.get(p.target), ocupados);
  };
  for (const p of ordem) rotas.set(p.id, tracar(p, ocupadosPara(p)));
  // Segunda passada: quem ainda ficou perto de uma linha traçada depois dela tenta de novo, vendo todas.
  for (const p of ordem) {
    const ocupados = ocupadosPara(p);
    const antes = conflitos(rotas.get(p.id)!, ocupados);
    if (!antes) continue;
    const nova = tracar(p, ocupados);
    if (conflitos(nova, ocupados) < antes) rotas.set(p.id, nova);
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

export type TamanhoRotulo = { id: string; largura: number; altura: number };

/** Respiro entre a caixa de um rótulo e a linha ou seta de outra ligação (unidades do desenho). */
const FOLGA_ROTULO = 4;
/** Meia largura da ponta de seta, que passa do traço nos últimos trechos da ligação. */
const PONTA_SETA = 9;

export function caixaNoPonto(p: Ponto, largura: number, altura: number): Caixa {
  return { left: p.x - largura / 2, right: p.x + largura / 2, top: p.y - altura / 2, bottom: p.y + altura / 2 };
}

/**
 * Posição de cada rótulo ("SIM", "NÃO", condição, passagem), vendo todas as ligações juntas: fica na posição
 * de sempre quando ela está livre; senão anda pela própria linha (ou logo ao lado) até um ponto sem card,
 * sem outro rótulo e sem linha ou seta de outra ligação.
 */
export function posicoesDosRotulos(
  itens: readonly TamanhoRotulo[], rotas: ReadonlyMap<string, Ponto[]>, fixas: readonly Caixa[],
): Map<string, Ponto> {
  const posicoes = new Map<string, Ponto>();
  const postas: Caixa[] = [];
  const sobrepoe = (a: Caixa, b: Caixa) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  for (const { id, largura, altura } of itens) {
    const pontos = rotas.get(id);
    if (!pontos) continue;
    const alheias = [...rotas].flatMap(([outra, linha]) => outra === id ? [] : linha.slice(1).map((b, i) => ({
      a: linha[i], b, folga: i === linha.length - 2 ? PONTA_SETA : FOLGA_ROTULO,
    })));
    // Cobrir card ou nome de elemento esconde o rótulo: pesa muito mais do que passar por cima de linha.
    const choques = (p: Ponto) => {
      const caixa = caixaNoPonto(p, largura, altura);
      return alheias.filter((t) => cortaCaixa(t.a, t.b, caixa, t.folga)).length * 10 +
        postas.filter((c) => sobrepoe(caixa, c)).length * 10 +
        fixas.filter((c) => sobrepoe(caixa, c)).length * 100;
    };
    const preferida = posicaoRotulo(pontos, [...fixas], largura, altura);
    const trechos = pontos.slice(1).map((b, i) => {
      const a = pontos[i];
      return { a, b, tamanho: Math.abs(b.x - a.x) + Math.abs(b.y - a.y), horizontal: a.y === b.y };
    }).sort((m, n) => Number(n.horizontal) - Number(m.horizontal) || n.tamanho - m.tamanho);
    // Ao longo da linha, do meio de cada trecho para as pontas; depois, encostado de um lado ou do outro.
    const candidatas = [preferida];
    for (const afastamento of [0, 1, -1]) {
      for (const { a, b, tamanho, horizontal } of trechos) {
        const dx = horizontal ? 0 : afastamento * (largura / 2 + FOLGA_ROTULO);
        const dy = horizontal ? afastamento * (altura / 2 + FOLGA_ROTULO) : 0;
        for (let d = 0; d <= tamanho / 2; d += 8) {
          for (const lado of d ? [-1, 1] : [1]) {
            const t = tamanho ? 0.5 + (lado * d) / tamanho : 0.5;
            candidatas.push({ x: a.x + (b.x - a.x) * t + dx, y: a.y + (b.y - a.y) * t + dy });
          }
        }
      }
    }
    let melhor = { ponto: preferida, nota: choques(preferida) };
    for (const ponto of candidatas) {
      if (!melhor.nota) break;
      const nota = choques(ponto);
      if (nota < melhor.nota) melhor = { ponto, nota };
    }
    posicoes.set(id, melhor.ponto);
    postas.push(caixaNoPonto(melhor.ponto, largura, altura));
  }
  return posicoes;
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
