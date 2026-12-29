import { formatarParaCampo, lerNumero } from "./formato.ts";
import { t as tr } from "./i18n/index.ts";

/**
 * Maior valor aceito ao digitar em cada tipo de campo. São tetos de bom senso, bem acima do uso real:
 * servem para barrar erro de digitação (ex.: 999999999999), não para limitar a operação.
 * Só valem para o que é digitado. Backups e arquivos já existentes nunca são cortados.
 */
export const MAXIMO = {
  tempoMinutos: 100_000,
  vezesPorMes: 1_000_000,
  custoHora: 100_000,
  reaisPorMes: 100_000_000,
  custoPorUso: 1_000_000,
  /** Horas de um mês de 31 dias. */
  horasPorMes: 744,
  salarioMensal: 1_000_000,
  encargosPercentual: 300,
  quantidade: 1_000_000,
  investimento: 1_000_000_000,
} as const;

export type LeituraCampo = { valor: number | null; erro: string | null };

/** Lê o que foi digitado e explica, em português, por que um valor não serve. */
export function lerCampo(texto: string, maximo: number): LeituraCampo {
  if (!texto.trim()) return { valor: null, erro: null };
  const n = lerNumero(texto);
  if (n === null) return { valor: null, erro: tr("erro.soNumeros") };
  if (n < 0) return { valor: null, erro: tr("erro.negativo") };
  if (n > maximo) return { valor: null, erro: tr("erro.maximo", { n: formatarParaCampo(maximo) }) };
  return { valor: n, erro: null };
}
