import { ehAtividade } from "./elementos.ts";
import type { Cenario, Cliente } from "./tipos.ts";

/** Quantas atividades usam o cargo, por cenário, e em quantos fluxos ele aparece. */
export type UsoCargo = {
  atual: number;
  proposto: number;
  /** atual + proposto: cada versão conta, pois são desenhos independentes. */
  total: number;
  fluxos: number;
};

const VAZIO: UsoCargo = { atual: 0, proposto: 0, total: 0, fluxos: 0 };

/**
 * Conta, em todos os fluxos do cliente (Atual e Proposto), as atividades que usam cada cargo.
 * Só Atividades contam: Início, Fim, Decisão, Subprocesso e Raia não têm cargo próprio.
 * Cargos sem uso também aparecem, com zeros.
 */
export function usoDosCargos(cliente: Pick<Cliente, "cargos" | "fluxos">): Map<string, UsoCargo> {
  const uso = new Map<string, UsoCargo>(cliente.cargos.map((c) => [c.id, { ...VAZIO }]));
  const contar = (cenario: Cenario, campo: "atual" | "proposto", vistos: Set<string>) => {
    for (const n of cenario.nodes) {
      const u = n.data.cargoId ? uso.get(n.data.cargoId) : undefined;
      if (!u || !ehAtividade(n)) continue;
      u[campo] += 1;
      u.total += 1;
      vistos.add(n.data.cargoId!);
    }
  };
  for (const f of cliente.fluxos) {
    const vistos = new Set<string>();
    contar(f.atual, "atual", vistos);
    if (f.proposto) contar(f.proposto, "proposto", vistos);
    for (const id of vistos) uso.get(id)!.fluxos += 1;
  }
  return uso;
}

export function usoDoCargo(cliente: Pick<Cliente, "cargos" | "fluxos">, cargoId: string): UsoCargo {
  return usoDosCargos(cliente).get(cargoId) ?? { ...VAZIO };
}
