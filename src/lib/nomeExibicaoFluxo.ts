/** Remove apenas o sufixo de cenário na apresentação; preserva o nome armazenado. */
export function nomeExibicaoFluxo(nome: string): string {
  return nome.replace(/(?:\s+[·-]\s*(?:Atual|Proposto)|\s+\((?:Atual|Proposto)\))\s*$/i, "");
}
