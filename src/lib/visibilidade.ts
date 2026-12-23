// Quanto deslocar a visão (px na tela) para um retângulo ficar dentro de uma área, com folga.
// Só o necessário: se já está visível, devolve zero (a visão não "foge").

/** Pede ao card de custo do canvas que recolha para uma linha (o desenho não cabe livre dos painéis). */
export const EVENTO_RECOLHER_CONSOLIDADO = "expert-flow:recolher-consolidado";

export type Retangulo = { left: number; top: number; right: number; bottom: number };

function eixo(ini: number, fim: number, areaIni: number, areaFim: number, margem: number): number {
  const minimo = areaIni + margem;
  const maximo = areaFim - margem;
  // Maior que a área: alinha o início (título do card) à borda.
  if (fim - ini > maximo - minimo) return minimo - ini;
  if (fim > maximo) return maximo - fim;
  if (ini < minimo) return minimo - ini;
  return 0;
}

export function deslocamentoParaVisivel(alvo: Retangulo, area: Retangulo, margem = 24): { x: number; y: number } {
  return {
    x: eixo(alvo.left, alvo.right, area.left, area.right, margem),
    y: eixo(alvo.top, alvo.bottom, area.top, area.bottom, margem),
  };
}

/**
 * Reteste de 23/12: o card selecionado e seus vizinhos diretos, como um retângulo só, quando o grupo cabe na área
 * (com margem dos dois lados). Vizinhos que não cabem juntos ficam de fora, do mais distante para o mais perto;
 * no limite, devolve só o card.
 */
export function grupoQueCabe(alvo: Retangulo, vizinhos: Retangulo[], area: Retangulo, margem = 24): Retangulo {
  const largura = area.right - area.left - 2 * margem;
  const altura = area.bottom - area.top - 2 * margem;
  const centro = (r: Retangulo) => ({ x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 });
  const c = centro(alvo);
  const distancia = (r: Retangulo) => Math.hypot(centro(r).x - c.x, centro(r).y - c.y);
  const ordem = [...vizinhos].filter((r) => [r.left, r.top, r.right, r.bottom].every(Number.isFinite)).sort((a, b) => distancia(a) - distancia(b));
  let grupo = alvo;
  for (const r of ordem) {
    const unido = { left: Math.min(grupo.left, r.left), top: Math.min(grupo.top, r.top), right: Math.max(grupo.right, r.right), bottom: Math.max(grupo.bottom, r.bottom) };
    if (unido.right - unido.left > largura || unido.bottom - unido.top > altura) continue;
    grupo = unido;
  }
  return grupo;
}

/**
 * v0.7.0 — Celular: a folha inferior (painel da atividade) fica por cima do desenho. A área útil
 * termina no topo da folha, para o card selecionado não ficar escondido embaixo dela.
 */
export function areaAcimaDaFolha(area: Retangulo, folha: Retangulo | null | undefined): Retangulo {
  if (!folha || folha.top <= area.top || folha.top >= area.bottom) return area;
  return { left: area.left, top: area.top, right: area.right, bottom: folha.top };
}

type Ponto = { x: number; y: number };

// Nós virtualizados podem estar fora do DOM e ainda sem medidas.
export function projetarNo(
  no: { position: Ponto; positionAbsolute?: Ponto; width?: number | null; height?: number | null },
  tamanho: { largura: number; altura: number },
  vista: Ponto & { zoom: number },
  desenho: Retangulo,
): Retangulo {
  const posicao = no.positionAbsolute ?? no.position;
  const left = desenho.left + vista.x + posicao.x * vista.zoom;
  const top = desenho.top + vista.y + posicao.y * vista.zoom;
  return {
    left, top,
    right: left + (no.width ?? tamanho.largura) * vista.zoom,
    bottom: top + (no.height ?? tamanho.altura) * vista.zoom,
  };
}

const cruza = (a: Retangulo, b: Retangulo) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const mover = (r: Retangulo, d: Ponto): Retangulo => ({ left: r.left + d.x, right: r.right + d.x, top: r.top + d.y, bottom: r.bottom + d.y });

/**
 * Teste de 23/12 (F27): o card de custo e a barra de ferramentas flutuam sobre o desenho e chegavam a esconder cards
 * (o Fim e o Aprovar). Devolve o menor deslocamento da visão (só na horizontal ou só na vertical) que tira os cards
 * de baixo dos painéis sem empurrar nenhum card visível para fora da área do desenho.
 * - `{ x: 0, y: 0 }`: nada coberto.
 * - `null`: não há deslocamento que resolva (desenho grande demais); quem chama decide (ex.: recolher o card).
 */
export function deslocamentoParaLiberar(
  nos: Retangulo[], paineis: Retangulo[], area: Retangulo, margem = 16,
): Ponto | null {
  const visiveis = nos.filter((n) => cruza(n, area));
  const obstaculos = paineis.filter((p) => p.right > p.left && p.bottom > p.top);
  const cobertos = visiveis.filter((n) => obstaculos.some((p) => cruza(n, p)));
  if (!cobertos.length) return { x: 0, y: 0 };
  const candidatos: Ponto[] = [];
  for (const p of obstaculos) for (const n of cobertos) {
    if (!cruza(n, p)) continue;
    candidatos.push({ x: p.left - margem - n.right, y: 0 }, { x: 0, y: p.bottom + margem - n.top });
  }
  const cabe = (d: Ponto) => visiveis.every((n) => {
    const m = mover(n, d);
    return m.left >= area.left && m.right <= area.right && m.top >= area.top && m.bottom <= area.bottom &&
      !obstaculos.some((p) => cruza(m, p));
  });
  const ordem = candidatos.sort((a, b) => Math.abs(a.x) + Math.abs(a.y) - (Math.abs(b.x) + Math.abs(b.y)));
  return ordem.find(cabe) ?? null;
}

export function dimensoesValidas({ width, height }: { width: number; height: number }) {
  return Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0;
}

export function viewportValido({ x, y, zoom }: Ponto & { zoom: number }) {
  return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(zoom) && zoom > 0;
}
