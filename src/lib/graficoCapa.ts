import { contarIncompletas, type ResumoCenario } from "./custos.ts";
import { t as tr } from "./i18n/index.ts";

// Gráfico da capa (F3-B): barras Atual × Proposto por componente de custo mensal.
// Função pura: o componente só desenha. Sem Proposto = só a barra Atual, sem inventar comparação.

export type BarraCapa = { chave: "pessoas" | "sistemas" | "equipamentos" | "total"; rotulo: string; atual: number; proposto: number | null };
export type GraficoCapa = { barras: BarraCapa[]; maximo: number; temProposto: boolean; incompleto: boolean };

const sistemas = (r: ResumoCenario) => r.usoMensal + r.sistemasMensal;

export function graficoCapa(atual: ResumoCenario, proposto: ResumoCenario | null): GraficoCapa {
  const barras: BarraCapa[] = [
    { chave: "pessoas", rotulo: tr("grafico.pessoas"), atual: atual.pessoasMensal, proposto: proposto ? proposto.pessoasMensal : null },
    { chave: "sistemas", rotulo: tr("card.sistemas"), atual: sistemas(atual), proposto: proposto ? sistemas(proposto) : null },
    ...(atual.equipamentosMensal > 0 || (proposto?.equipamentosMensal ?? 0) > 0
      ? [{ chave: "equipamentos" as const, rotulo: tr("composicao.equipamentos"), atual: atual.equipamentosMensal, proposto: proposto ? proposto.equipamentosMensal : null }]
      : []),
    { chave: "total", rotulo: "Total",atual: atual.totalMensal, proposto: proposto ? proposto.totalMensal : null },
  ];
  const maximo = Math.max(0, ...barras.flatMap((b) => [b.atual, b.proposto ?? 0]));
  const incompleto =
    contarIncompletas(atual) > 0 ||
    (proposto !== null && contarIncompletas(proposto) > 0) ||
    atual.recursosIncompletos.length > 0 ||
    (proposto?.recursosIncompletos.length ?? 0) > 0;
  return { barras, maximo, temProposto: proposto !== null, incompleto };
}

/** Largura proporcional (0–1) com piso visual para valores > 0 não sumirem. */
export function proporcao(valor: number, maximo: number): number {
  if (maximo <= 0 || valor <= 0) return 0;
  return Math.max(0.02, Math.min(1, valor / maximo));
}
