/** Largura (unidades do desenho) que continua legível numa página A4 deitada. */
const LARGURA_LEGIVEL = 1300;
/** Repetição entre faixas vizinhas: maior que um card (208), para nenhum aparecer só cortado. */
const SOBREPOSICAO = 240;

export type Recorte = { x: number; largura: number };

/** Divide um desenho largo em faixas da esquerda para a direita. Vazio = já é legível inteiro. */
export function recortesDoDesenho(largura: number): Recorte[] {
  if (!(largura > LARGURA_LEGIVEL)) return [];
  const total = Math.ceil((largura - SOBREPOSICAO) / (LARGURA_LEGIVEL - SOBREPOSICAO));
  const faixa = (largura + SOBREPOSICAO * (total - 1)) / total;
  return Array.from({ length: total }, (_, i) => ({ x: i * (faixa - SOBREPOSICAO), largura: faixa }));
}
