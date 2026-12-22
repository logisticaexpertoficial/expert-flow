// UX-01 — Elementos novos não podem nascer escondidos atrás de painéis flutuantes (paleta, legenda, minimapa…).
// Função pura (testável sem navegador): trabalha com retângulos na tela (px).
export type Retangulo = { left: number; top: number; right: number; bottom: number };

const cruza = (a: Retangulo, b: Retangulo) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const infla = (r: Retangulo, m: number): Retangulo => ({ left: r.left - m, top: r.top - m, right: r.right + m, bottom: r.bottom + m });

/**
 * Quanto mover o desenho (em px de tela) para o elemento ficar inteiro na área visível do canvas e fora dos painéis.
 * Devolve null se já está bem posicionado (ou se não há onde caber: então não mexe).
 * Escolhe o lugar livre mais perto de onde o elemento já está, para o desenho "andar" o mínimo.
 */
export function ajusteParaVisivel(
  no: Retangulo,
  canvas: Retangulo,
  paineis: readonly Retangulo[],
  opcoes: { margem?: number; passo?: number } = {},
): { dx: number; dy: number } | null {
  const margem = opcoes.margem ?? 16;
  const passo = opcoes.passo ?? 16;
  const util = { left: canvas.left + margem, top: canvas.top + margem, right: canvas.right - margem, bottom: canvas.bottom - margem };
  const barreiras = paineis.map((p) => infla(p, 8));
  const largura = no.right - no.left;
  const altura = no.bottom - no.top;
  const ok = (r: Retangulo) => r.left >= util.left && r.top >= util.top && r.right <= util.right && r.bottom <= util.bottom && !barreiras.some((b) => cruza(r, b));
  if (ok(no)) return null;
  let melhor: { dx: number; dy: number; d: number } | null = null;
  for (let y = util.top; y + altura <= util.bottom; y += passo)
    for (let x = util.left; x + largura <= util.right; x += passo) {
      const c = { left: x, top: y, right: x + largura, bottom: y + altura };
      if (!ok(c)) continue;
      const dx = x - no.left, dy = y - no.top, d = Math.hypot(dx, dy);
      if (!melhor || d < melhor.d) melhor = { dx, dy, d };
    }
  return melhor ? { dx: Math.round(melhor.dx), dy: Math.round(melhor.dy) } : null;
}
