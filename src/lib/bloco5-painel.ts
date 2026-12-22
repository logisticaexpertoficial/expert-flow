import { resumoCenario, type CustoEtapa } from "./custos.ts";
import { formatarBRL, formatarNumero } from "./formato.ts";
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
  return quantidade > 0 ? `também em ${quantidade} ${quantidade === 1 ? "fluxo" : "fluxos"}` : "sem uso em outros fluxos";
}

/** Apenas apresenta o resultado do cálculo existente, sem recalcular parcelas. */
export function formulaPremissa(custo: Pick<CustoEtapa, "custoHora" | "tempoMinutos" | "frequenciaMensal" | "usoMensal" | "mensal">): string {
  return `${formatarBRL(custo.custoHora)}/h × (${formatarNumero(custo.tempoMinutos)} min ÷ 60) × ${formatarNumero(custo.frequenciaMensal)} vezes/mês + ${formatarBRL(custo.usoMensal)} de sistemas por uso/mês = ${formatarBRL(custo.mensal)} de custo direto/mês`;
}

/** Nomes para tooltip; mesma abrangência da contagem de compartilhamento. */
export function nomesOutrosFluxos(cliente: Cliente, fluxoId: string, sistemaId: string): string[] {
  return cliente.fluxos.filter((f) => f.id !== fluxoId && [f.atual, f.proposto].some((c) => c && resumoCenario(c, cliente).sistemasConsolidados.some((s) => s.id === sistemaId))).map((f) => f.nome);
}
