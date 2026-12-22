// Retorno do investimento (payback simples). Só apresentação derivada: não altera nenhum total do motor.
// meses = investimento único ÷ economia mensal líquida (a mesma "Economia total" do Comparativo).
export type Retorno =
  | { estado: "sem-investimento" }
  | { estado: "sem-economia"; investimento: number }
  | { estado: "ok"; investimento: number; meses: number };

export function retornoDoInvestimento(investimento: number | null | undefined, economiaMensal: number): Retorno {
  if (typeof investimento !== "number" || !Number.isFinite(investimento) || investimento <= 0) return { estado: "sem-investimento" };
  if (!Number.isFinite(economiaMensal) || economiaMensal < 0.005) return { estado: "sem-economia", investimento };
  return { estado: "ok", investimento, meses: investimento / economiaMensal };
}

const um = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** "menos de 1 mês", "1 mês", "12,5 meses". Arredonda para cima na casa decimal para não prometer retorno antes da hora. */
export function formatarMeses(meses: number): string {
  if (!Number.isFinite(meses) || meses < 0) return "—";
  if (meses < 1) return "menos de 1 mês";
  const m = Math.ceil(meses * 10 - 1e-9) / 10;
  return m === 1 ? "1 mês" : `${um.format(m)} meses`;
}
