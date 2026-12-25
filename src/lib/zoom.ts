export function limitarZoom(percentual: number) {
  return Math.max(25, Math.min(800, percentual));
}

type Retangulo = { left: number; top: number; right: number; bottom: number };

/** O elemento está inteiro dentro da área visível (1 px de tolerância de arredondamento). */
export function inicioNaTela(area: Retangulo, elemento: Retangulo): boolean {
  return elemento.left >= area.left - 1 && elemento.right <= area.right + 1 && elemento.top >= area.top - 1 && elemento.bottom <= area.bottom + 1;
}

/**
 * Novo deslocamento ao trocar o zoom mantendo parado o ponto `ancora` (px a partir do centro do visor).
 * `razao` = zoom novo ÷ zoom atual.
 */
export function deslocamentoAoAmpliar(posicao: { x: number; y: number }, ancora: { x: number; y: number }, razao: number) {
  return { x: ancora.x - (ancora.x - posicao.x) * razao, y: ancora.y - (ancora.y - posicao.y) * razao };
}
