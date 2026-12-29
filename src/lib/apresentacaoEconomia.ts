import { idiomaAtivo, t as tr } from "./i18n/index.ts";

// Trabalha em centavos para que a igualdade também feche com os valores exibidos.
export function decomporEconomia(economiaPessoas: number, economiaTotal: number) {
  const pessoas = Math.sign(economiaPessoas) * Math.round(Math.abs(economiaPessoas) * 100);
  const total = Math.sign(economiaTotal) * Math.round(Math.abs(economiaTotal) * 100);
  return { pessoas, custosAdicionados: pessoas - total, total };
}

/** "0,9 pessoa", "1,5 pessoa", "2,0 pessoas": plural só a partir de 2 (já arredondado a uma casa). Em inglês, só 1 é singular. */
export function pessoasEmTempoIntegral(valor: number): string {
  const n = Math.round(valor * 10) / 10;
  const singular = idiomaAtivo() === "en" ? n === 1 : n < 2;
  return `${n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${singular ? tr("gente.pessoa") : tr("gente.pessoas")}`;
}
