import type { Cliente, NomeCenario } from "./tipos.ts";
/** Considera Atual e Proposto para impedir ciclos até na troca de cenário. */
export function erroReferencia(
  cliente: Pick<Cliente, "fluxos">,
  origem: string,
  destino: string,
): string | null {
  if (!cliente.fluxos.some((f) => f.id === destino))
    return "Fluxo apontado excluído ou inexistente.";
  const visitados = new Set<string>();
  function alcanca(id: string): boolean {
    if (id === origem) return true;
    if (visitados.has(id)) return false;
    visitados.add(id);
    const f = cliente.fluxos.find((f) => f.id === id);
    return [...(f?.atual.nodes ?? []), ...(f?.proposto?.nodes ?? [])].some(
      (n) =>
        n.type === "subprocesso" &&
        n.data.fluxoRefId &&
        alcanca(n.data.fluxoRefId),
    );
  }
  return alcanca(destino)
    ? "Esta referência criaria um ciclo entre fluxos."
    : null;
}
export function cenarioReferenciado(
  cliente: Pick<Cliente, "fluxos">,
  id: string,
  nome: NomeCenario,
) {
  const f = cliente.fluxos.find((f) => f.id === id);
  return f ? (nome === "proposto" ? (f.proposto ?? f.atual) : f.atual) : null;
}
