import { tituloCurto } from "./formato.ts";
import type { Cargo } from "./tipos.ts";

// Tons suaves: identidade pelo selo quadrado, separada de bordas de modo e pontos de marca.
export const CORES_CARGO = ["#e2d8cc", "#d7dfda", "#dcd9e5", "#d4dfe3", "#e6d8dc", "#dfdfcd", "#d3d9cf", "#ddd4cf"] as const;
export function iniciaisCargo(nome: string): string {
  return tituloCurto(nome).split(/\s+/u).filter(Boolean).slice(0, 2).map((p) => p.match(/[\p{L}\p{N}]/u)?.[0] ?? Array.from(p)[0]).join("").toLocaleUpperCase("pt-BR") || "?";
}
export function identidadeCargo(cargoId: string | null | undefined, cargos: readonly Cargo[]) {
  const indice = cargos.findIndex((c) => c.id === cargoId);
  const cargo = cargos[indice];
  return cargo
    ? { nome: cargo.nome, iniciais: iniciaisCargo(cargo.nome), cor: CORES_CARGO[indice % CORES_CARGO.length] }
    : { nome: "Sem cargo", iniciais: "?", cor: "#e5e7eb" };
}
