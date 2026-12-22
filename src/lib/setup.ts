import type { Cliente } from "./tipos.ts";

/** O cadastro inicial exige cargos e sistemas; fluxos não bloqueiam o setup. */
export function estadoSetup(cliente: Pick<Cliente, "cargos" | "sistemas" | "fluxos">) {
  const cargos = cliente.cargos.length;
  const sistemas = cliente.sistemas.length;
  const fluxos = cliente.fluxos.length;
  // Recursos são opcionais: não bloqueiam o setup.
  const abaPendente: "gente" | "sistemas" | null =
    cargos === 0 ? "gente" : sistemas === 0 ? "sistemas" : null;

  return { cargos, sistemas, fluxos, completo: abaPendente === null, abaPendente };
}
