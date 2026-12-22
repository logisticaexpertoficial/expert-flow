import {
  aceitaSaida,
  HANDLE_DECISAO_NAO,
  novaLigacao,
  tipoDoNo,
  validarLigacao,
  type ConexaoValida,
  type NovaConexao,
} from "./elementos.ts";
import type { Cenario } from "./tipos.ts";

/** A decisão usa a direita primeiro e o ponto inferior em seguida. O rótulo vem de novaLigacao. */
export function saidaPorClique(cenario: Cenario, id: string): string | null {
  const no = cenario.nodes.find((n) => n.id === id);
  if (!no || tipoDoNo(no) !== "decisao") return null;
  const usadas = new Set(cenario.edges.filter((e) => e.source === id).map((e) => e.sourceHandle ?? null));
  return usadas.has(null) && !usadas.has(HANDLE_DECISAO_NAO) ? HANDLE_DECISAO_NAO : null;
}

export function cliqueParaConectar(cenario: Cenario, origemId: string | null, id: string): {
  origemId: string | null;
  conexao: ConexaoValida | null;
} {
  if (origemId === id) return { origemId: null, conexao: null };
  if (!origemId || !cenario.nodes.some((n) => n.id === origemId)) {
    return { origemId: aceitaSaida(cenario.nodes.find((n) => n.id === id)) ? id : null, conexao: null };
  }
  const conexao = validarLigacao(cenario, { source: origemId, target: id, sourceHandle: saidaPorClique(cenario, origemId) });
  return { origemId: conexao ? null : origemId, conexao };
}

export function adicionarLigacao(cenario: Cenario, conexao: NovaConexao): Cenario {
  const aresta = novaLigacao(cenario, conexao);
  return aresta ? { ...cenario, edges: [...cenario.edges, aresta] } : cenario;
}

export function validarReconexao(cenario: Cenario, id: string, proposta: NovaConexao) {
  const aresta = cenario.edges.find((e) => e.id === id);
  if (!aresta) return null;
  const conexao = validarLigacao(cenario, proposta, id);
  if (!conexao) return null;
  if (aresta.source === conexao.source && aresta.target === conexao.target &&
      (aresta.sourceHandle ?? null) === conexao.sourceHandle && (aresta.targetHandle ?? null) === conexao.targetHandle) return null;
  return { aresta, conexao };
}
