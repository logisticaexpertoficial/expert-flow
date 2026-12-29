import { resumoCenario, type CustoEtapa } from "./custos.ts";
import { formatarNumero } from "./formato.ts";
import { brl } from "./i18n/formato.ts";
import { t } from "./i18n/index.ts";
import type { Cliente } from "./tipos.ts";

/** Uso em Atual ou Proposto, inclusive subprocessos; cada outro fluxo conta uma vez. */
export function outrosFluxosPorSistema(cliente: Cliente, fluxoId: string): Map<string, number> {
  const contagem = new Map<string, number>();
  for (const fluxo of cliente.fluxos) {
    if (fluxo.id === fluxoId) continue;
    const ids = new Set([fluxo.atual, fluxo.proposto].flatMap((cenario) =>
      cenario ? resumoCenario(cenario, cliente).sistemasConsolidados.map((s) => s.id) : [],
    ));
    for (const id of ids) contagem.set(id, (contagem.get(id) ?? 0) + 1);
  }
  return contagem;
}

export function textoCompartilhamento(quantidade: number): string {
  if (quantidade <= 0) return t("compartilhado.semUso");
  return t("compartilhado.tambem", { n: quantidade, fluxos: quantidade === 1 ? t("compartilhado.fluxo") : t("compartilhado.fluxos") });
}

/** Apenas apresenta o resultado do cálculo existente, sem recalcular parcelas. */
export function formulaPremissa(custo: Pick<CustoEtapa, "custoHora" | "tempoMinutos" | "frequenciaMensal" | "usoMensal" | "mensal">): string {
  return t("premissa.formula", { hora: brl(custo.custoHora), min: formatarNumero(custo.tempoMinutos), vezes: formatarNumero(custo.frequenciaMensal), uso: brl(custo.usoMensal), mensal: brl(custo.mensal) });
}

/** Nomes para tooltip; mesma abrangência da contagem de compartilhamento. */
export function nomesOutrosFluxos(cliente: Cliente, fluxoId: string, sistemaId: string): string[] {
  return cliente.fluxos.filter((f) => f.id !== fluxoId && [f.atual, f.proposto].some((c) => c && resumoCenario(c, cliente).sistemasConsolidados.some((s) => s.id === sistemaId))).map((f) => f.nome);
}
