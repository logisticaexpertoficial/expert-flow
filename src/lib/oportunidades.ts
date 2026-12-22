import {
  atividadesDoCenario,
  custoEtapa,
  type ContextoCusto,
} from "./custos.ts";
import { tipoAtividadeEfetivo } from "./tipoAtividade.ts";
import type { Cenario } from "./tipos.ts";
export const REGRA_OPORTUNIDADES =
  "Pontuação de 0 a 100: média de três parcelas, cada uma limitada a 100%: custo direto mensal ÷ R$ 1.000, frequência mensal ÷ 100 e tempo de pessoa por execução ÷ 60 min. Considera atividades com modo de execução manual ou híbrido. É uma priorização para análise, não uma previsão de economia.";
export function oportunidades(cenario: Cenario, contexto: ContextoCusto) {
  return atividadesDoCenario(cenario)
    .filter((n) => n.data.modo === "manual" || n.data.modo === "hibrida")
    .map((n) => {
      const c = custoEtapa(n, contexto);
      const pontuacao = Math.round(
        (100 / 3) *
          (Math.min(c.mensal / 1000, 1) +
            Math.min(c.frequenciaMensal / 100, 1) +
            Math.min(c.tempoMinutos / 60, 1)),
      );
      return { ...c, tipo: tipoAtividadeEfetivo(n.data).tipo, pontuacao };
    })
    .sort(
      (a, b) =>
        b.pontuacao - a.pontuacao ||
        b.mensal - a.mensal ||
        a.id.localeCompare(b.id),
    )
    .slice(0, 5);
}
