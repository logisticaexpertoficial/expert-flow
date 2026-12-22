import type { EstadoProposto, Fluxo } from "./tipos.ts";

export function ehEstadoProposto(valor: unknown): valor is EstadoProposto {
  return valor === "rascunho" || valor === "em_validacao" || valor === "aprovado";
}

export function estadoDoProposto(fluxo: Pick<Fluxo, "proposto" | "estadoProposto">): EstadoProposto | null {
  if (fluxo.proposto === null) return null;
  return ehEstadoProposto(fluxo.estadoProposto) ? fluxo.estadoProposto : "rascunho";
}

export function rotuloEstadoProposto(estado: EstadoProposto): string {
  return { rascunho: "Rascunho", em_validacao: "Em validação", aprovado: "Aprovado" }[estado];
}
