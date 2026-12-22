import { ehAtividade } from "./elementos.ts";
import type { Cliente } from "./tipos.ts";
import type { UsoCargo } from "./gente.ts";

/** Cada versão de uma atividade conta separadamente, como no cadastro de cargos. */
export type UsoSistema = UsoCargo;

/** Conta atividades locais de todos os fluxos; referências de subprocesso não duplicam usos. */
export function usoDosSistemas(cliente: Pick<Cliente, "sistemas" | "fluxos">): Map<string, UsoSistema> {
  const usos = new Map<string, UsoSistema>(cliente.sistemas.map((s) => [s.id, { atual: 0, proposto: 0, total: 0, fluxos: 0 }]));
  for (const fluxo of cliente.fluxos) {
    const vistos = new Set<string>();
    for (const campo of ["atual", "proposto"] as const) {
      for (const no of fluxo[campo]?.nodes ?? []) {
        if (!ehAtividade(no)) continue;
        for (const id of new Set(no.data.sistemaIds)) {
          const uso = usos.get(id);
          if (!uso) continue;
          uso[campo] += 1;
          uso.total += 1;
          vistos.add(id);
        }
      }
    }
    for (const id of vistos) usos.get(id)!.fluxos += 1;
  }
  return usos;
}
