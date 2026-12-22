// Trabalha em centavos para que a igualdade também feche com os valores exibidos.
export function decomporEconomia(economiaPessoas: number, economiaTotal: number) {
  const pessoas = Math.sign(economiaPessoas) * Math.round(Math.abs(economiaPessoas) * 100);
  const total = Math.sign(economiaTotal) * Math.round(Math.abs(economiaTotal) * 100);
  return { pessoas, custosAdicionados: pessoas - total, total };
}
