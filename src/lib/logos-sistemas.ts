import type { Sistema } from "./tipos.ts";

/** Resumo visual estável: até três sistemas, preservando a ordem dos vínculos. */
export function resumirLogos(sistemas: readonly Sistema[]) {
  return { visiveis: sistemas.slice(0, 3), restantes: sistemas.slice(3) };
}
