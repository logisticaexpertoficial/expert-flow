const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const numero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export type PeriodoBRL = "mês" | "ciclo" | "h" | "ano";

/** Sufixo unido ao valor; espaços internos não permitem quebra de linha. */
function comPeriodo(valor: string, periodo?: PeriodoBRL): string {
  return valor.replace(/ /g, "\u00a0") + (periodo ? `/${periodo}` : "");
}

export function formatarBRL(valor: number, periodo?: PeriodoBRL): string {
  // Abaixo de meio centavo o valor é zero: nunca "−R$ 0,00" (ruído de ponto flutuante ou −0).
  const v = Number.isFinite(valor) && Math.abs(valor) >= 0.005 ? valor : 0;
  return comPeriodo(moeda.format(v).replace("-", "−"), periodo);
}

/**
 * UX-13 — Regra única de leitura da variação de custo: ↓ = o custo cai (economia, verde); ↑ = o custo sobe
 * (aumento, vermelho). Sem "−" nem "+" na frente do valor. `economia` > 0 quando o Proposto custa menos que o Atual.
 * Só apresentação: não calcula nada novo.
 */
export function variacaoDeCusto(economia: number): { tipo: "economia" | "aumento" | "igual"; seta: "↓" | "↑" | ""; abs: number } {
  const v = Number.isFinite(economia) ? economia : 0;
  if (Math.abs(v) < 0.005) return { tipo: "igual", seta: "", abs: 0 };
  return v > 0 ? { tipo: "economia", seta: "↓", abs: v } : { tipo: "aumento", seta: "↑", abs: -v };
}

export function formatarVariacao(economia: number, formatar: (n: number) => string = (n) => formatarBRL(n)): string {
  const { seta, abs } = variacaoDeCusto(economia);
  return seta ? `${seta}\u00a0${formatar(abs)}` : formatar(0);
}

export function formatarHoras(horas: number): string {
  return `${numero.format(Number.isFinite(horas) ? horas : 0)} h`;
}

export function formatarNumero(valor: number): string {
  return numero.format(Number.isFinite(valor) ? valor : 0);
}

export function formatarData(data: Date | string): string {
  const d = typeof data === "string" ? new Date(data) : data;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

// Milhar pt-BR: grupos de 3 dígitos separados por ponto ("1.000", "12.345,6"). "0.125" não é milhar.
const MILHAR_PT_BR = /^-?[1-9]\d{0,2}(?:\.\d{3})+(?:,\d*)?$/;
// Decimal simples com vírgula ou ponto ("85,50", "2.5", ",5", "60").
const DECIMAL = /^-?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/;

/**
 * Leitor único de números digitados. Segue o padrão brasileiro: ponto com 3 dígitos é milhar
 * ("1.000" = mil), vírgula é decimal. "2.5" continua valendo 2,5. Vazio ou inválido → null.
 */
export function lerNumero(texto: string): number | null {
  const limpo = texto.replace(/\s/g, "").replace(/^R\$/i, "");
  if (MILHAR_PT_BR.test(limpo)) return Number(limpo.replace(/\./g, "").replace(",", "."));
  if (DECIMAL.test(limpo)) return Number(limpo.replace(",", "."));
  return null;
}

const editavel = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 10 });

/** Número como aparece dentro de um campo editável: milhar com ponto, sem perder casas decimais. */
export function formatarParaCampo(valor: number | null): string {
  return valor === null || !Number.isFinite(valor) ? "" : editavel.format(valor);
}

const moedaCampo = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Reteste de 23/12: valor em R$ dentro de campo editável sempre com 2 casas ("12,50", não "12,5";
 * "27,05", não "27,045454"). Só a exibição arredonda: o valor guardado não muda até a pessoa digitar.
 */
export function formatarMoedaParaCampo(valor: number | null): string {
  return valor === null || !Number.isFinite(valor) ? "" : moedaCampo.format(valor);
}

/** Contagem em PT-BR; zero usa o plural. */
export function plural(n: number, singular: string, plural: string): string {
  const valor = Number.isFinite(n) ? n : 0;
  return `${formatarNumero(valor)} ${valor === 1 ? singular : plural}`;
}

/** A partir de R$ 10 mil o canvas abrevia; painéis mantêm centavos. */
export const LIMITE_COMPACTO_CANVAS = 10_000;
const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

/** BRL compacto canônico: inteiro abaixo de 10 mil, mil/mi com até uma decimal.
 * A promoção por arredondamento evita "1.000 mil". Só altera apresentação.
 * Ao usar no canvas, oferecer o valor completo no title/tooltip.
 */
export function formatarBRLCompacto(valor: number, periodo?: PeriodoBRL): string {
  const v = Number.isFinite(valor) ? valor : 0;
  const a = Math.abs(v);
  const sinal = v < 0 && Math.round(a) > 0 ? "−" : "";
  let texto: string;
  if (Math.round(a) < LIMITE_COMPACTO_CANVAS) texto = inteiro.format(Math.round(a));
  else if (Math.round(a / 100) < 10_000) texto = `${numero.format(a / 1000)} mil`;
  else texto = `${numero.format(a / 1_000_000)} mi`;
  return comPeriodo(`${sinal}R$ ${texto}`, periodo);
}

/** Nome preservado para os consumidores do canvas; mesma regra canônica. */
export const formatarBRLCanvas = formatarBRLCompacto;

/** Percentual em PT-BR, com menos tipográfico e sem zero negativo. */
export function formatarPercentual(valor: number): string {
  const v = Number.isFinite(valor) ? valor : 0;
  const texto = numero.format(Math.abs(v));
  return `${v < 0 && texto !== "0" ? "−" : ""}${texto}%`;
}

/** Título compacto para o canvas, com fallback para títulos compostos só de marcadores. */
export function tituloCurto(nome: string): string {
  const curto = nome.replace(/^\s*(?:\[[^\]]*\]\s*)+/, "").trim();
  return curto || nome;
}

/** Duração curta em PT-BR para o card: "30 min", "1 h", "1 h 30 min", "2,5 min". */
export function formatarDuracao(minutos: number): string {
  const m = Number.isFinite(minutos) && minutos > 0 ? minutos : 0;
  if (m < 60) return `${numero.format(m)} min`;
  const h = Math.floor(m / 60);
  const resto = Math.round((m - h * 60) * 10) / 10;
  return resto > 0 ? `${h} h ${numero.format(resto)} min` : `${h} h`;
}
