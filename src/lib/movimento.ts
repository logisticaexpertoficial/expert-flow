/** WCAG 2.3.3: com "reduzir movimento" ligado no sistema, o desenho pula direto para o destino. */
export function duracaoAnimacao(ms: number): number {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms;
}
