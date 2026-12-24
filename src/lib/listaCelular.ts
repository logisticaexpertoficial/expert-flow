import type { Cenario } from "./tipos.ts";

/** Respeita as ligações. Posição desempata ramos paralelos e trechos sem conexão. */
export function ordemDoFluxo({ nodes, edges }: Cenario) {
  const pendentes = new Set([...nodes].sort((a, b) =>
    a.position.x - b.position.x || a.position.y - b.position.y).map(n => n.id));
  const entradas = new Map([...pendentes].map(id => [id, 0]));
  const saidas = new Map<string, string[]>();
  for (const { source, target, data } of edges) {
    if (data?.tipo === "retorno" || !pendentes.has(source) || !pendentes.has(target)) continue;
    entradas.set(target, entradas.get(target)! + 1);
    const destinos = saidas.get(source) ?? [];
    destinos.push(target);
    saidas.set(source, destinos);
  }
  const ordem = new Map<string, number>();
  while (pendentes.size) {
    // Em ciclos sem retorno marcado, retoma pelo primeiro nó ainda não visitado.
    const id = [...pendentes].find(i => !entradas.get(i)) ?? pendentes.values().next().value!;
    pendentes.delete(id);
    ordem.set(id, ordem.size);
    for (const destino of saidas.get(id) ?? []) entradas.set(destino, entradas.get(destino)! - 1);
  }
  return ordem;
}
