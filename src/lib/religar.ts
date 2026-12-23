import { tipoDoNo, validarLigacao } from "./elementos.ts";
import { novoId } from "./id.ts";
import type { Aresta, Cenario } from "./tipos.ts";

/**
 * Ao excluir elementos que estavam no meio de um caminho (uma entrada e uma saída), liga o elemento
 * anterior ao seguinte, para o fluxo não ficar partido. É o espelho de "inserir entre", que já liga sozinho.
 *
 * - Segue cadeias de elementos excluídos (A → X → Y → B, excluindo X e Y, vira A → B).
 * - Mantém a saída e o rótulo da ligação de entrada (uma saída "Sim" de decisão continua "Sim").
 * - Não religa quando o elemento excluído tinha mais de uma entrada ou saída: aí não dá para saber o caminho certo.
 * - Fases (raias) não fazem parte do caminho e nunca são religadas.
 *
 * `cenario` deve ser o estado de ANTES da exclusão (com as ligações dos excluídos).
 * Devolve só as ligações novas; quem chama remove os excluídos e as ligações deles.
 */
export function ligacoesParaReligar(cenario: Cenario, idsExcluidos: Iterable<string>): Aresta[] {
  const excluidos = new Set(idsExcluidos);
  if (!excluidos.size) return [];
  const tipo = new Map(cenario.nodes.map((n) => [n.id, tipoDoNo(n)]));
  const entradas = new Map<string, Aresta[]>();
  const saidas = new Map<string, Aresta[]>();
  for (const e of cenario.edges) {
    (entradas.get(e.target) ?? entradas.set(e.target, []).get(e.target)!).push(e);
    (saidas.get(e.source) ?? saidas.set(e.source, []).get(e.source)!).push(e);
  }
  const passagem = (id: string) =>
    excluidos.has(id) && tipo.get(id) !== "raia" &&
    (entradas.get(id)?.length ?? 0) === 1 && (saidas.get(id)?.length ?? 0) === 1;

  const novas: Aresta[] = [];
  // Cenário de trabalho: sem os excluídos, com as ligações que vão sobrar e as novas (evita repetidas).
  let trabalho: Cenario = {
    ...cenario,
    nodes: cenario.nodes.filter((n) => !excluidos.has(n.id)),
    edges: cenario.edges.filter((e) => !excluidos.has(e.source) && !excluidos.has(e.target)),
  };
  for (const entrada of cenario.edges) {
    if (excluidos.has(entrada.source) || !excluidos.has(entrada.target)) continue;
    let atual = entrada.target;
    const vistos = new Set<string>();
    let saida: Aresta | undefined;
    while (passagem(atual) && !vistos.has(atual)) {
      vistos.add(atual);
      saida = saidas.get(atual)![0];
      if (!excluidos.has(saida.target)) break;
      atual = saida.target;
      saida = undefined;
    }
    if (!saida || excluidos.has(saida.target)) continue;
    const conexao = validarLigacao(trabalho, {
      source: entrada.source,
      target: saida.target,
      sourceHandle: entrada.sourceHandle ?? null,
      targetHandle: saida.targetHandle ?? null,
    });
    if (!conexao) continue;
    const aresta: Aresta = {
      id: novoId("lig-"),
      ...conexao,
      data: { rotulo: entrada.data?.rotulo ?? "", tipo: entrada.data?.tipo ?? "normal" },
    };
    novas.push(aresta);
    trabalho = { ...trabalho, edges: [...trabalho.edges, aresta] };
  }
  return novas;
}

/** Exclui elementos e suas ligações, religando o caminho quando possível. */
export function excluirReligando(cenario: Cenario, idsExcluidos: Iterable<string>): { cenario: Cenario; religadas: number } {
  const excluidos = new Set(idsExcluidos);
  const novas = ligacoesParaReligar(cenario, excluidos);
  return {
    cenario: {
      ...cenario,
      nodes: cenario.nodes.filter((n) => !excluidos.has(n.id)),
      edges: [...cenario.edges.filter((e) => !excluidos.has(e.source) && !excluidos.has(e.target)), ...novas],
    },
    religadas: novas.length,
  };
}
