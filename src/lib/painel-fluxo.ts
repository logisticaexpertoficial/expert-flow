import type { ResumoCenario } from "./custos.ts";
import { t as tr } from "./i18n/index.ts";
import { INFO_MODO, ORDEM_MODOS } from "./modos.ts";

/** Base percentual é sempre o Atual; sem custo-base, a variação é indefinida. */
export function economiaDoProposto(atual: number, proposto: number) {
  const mensal = atual - proposto;
  return { mensal, percentual: atual > 0 ? (mensal / atual) * 100 : null };
}

/** Cor única dos equipamentos (Recursos) em barras e legendas. */
export const COR_EQUIPAMENTOS = "#d97706";

/** Assinaturas separadas dos modos: as parcelas fecham com o total, sem rateio. */
export function composicaoCusto(r: ResumoCenario) {
  return [
    ...ORDEM_MODOS.map((modo) => ({
      id: modo, rotulo: INFO_MODO[modo].rotulo,
      cor: INFO_MODO[modo].cor, mensal: r.custosPorModo[modo],
    })),
    { id: "assinaturas", rotulo: tr("grafico.sistemasMensais"), cor: "#d1d5db", mensal: r.sistemasMensal },
    // v0.5.6: custo estimado dos equipamentos (só aparece quando o fluxo tem algum).
    ...(r.equipamentosMensal > 0 ? [{ id: "equipamentos", rotulo: tr("composicao.equipamentos"),cor: COR_EQUIPAMENTOS, mensal: r.equipamentosMensal }] : []),
  ].map((parte) => ({ ...parte, percentual: r.totalMensal > 0 ? (parte.mensal / r.totalMensal) * 100 : 0 }));
}
