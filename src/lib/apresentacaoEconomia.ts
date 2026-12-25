// Trabalha em centavos para que a igualdade também feche com os valores exibidos.
export function decomporEconomia(economiaPessoas: number, economiaTotal: number) {
  const pessoas = Math.sign(economiaPessoas) * Math.round(Math.abs(economiaPessoas) * 100);
  const total = Math.sign(economiaTotal) * Math.round(Math.abs(economiaTotal) * 100);
  return { pessoas, custosAdicionados: pessoas - total, total };
}

/** "0,9 pessoa", "1,5 pessoa", "2,0 pessoas": plural só a partir de 2 (já arredondado a uma casa). */
export function pessoasEmTempoIntegral(valor: number): string {
  const n = Math.round(valor * 10) / 10;
  return `${n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${n < 2 ? "pessoa" : "pessoas"}`;
}
