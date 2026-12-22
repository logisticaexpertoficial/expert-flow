import type { Cargo, EtapaData } from "./tipos.ts";

export type TaxaExibida = { valor: number | null; origem: "cargo" | "manual" | "nenhuma" };

/** R$/h mostrado, só para leitura, no rodapé da edição no card. */
export function taxaExibida(d: Pick<EtapaData, "cargoId" | "custoHoraManual">, cargos: Cargo[]): TaxaExibida {
  if (d.custoHoraManual !== null && d.custoHoraManual !== undefined) return { valor: d.custoHoraManual, origem: "manual" };
  const cargo = d.cargoId ? cargos.find((c) => c.id === d.cargoId) : undefined;
  return cargo ? { valor: cargo.custoHora, origem: "cargo" } : { valor: null, origem: "nenhuma" };
}
