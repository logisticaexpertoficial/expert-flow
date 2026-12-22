// UX-30 (enxuto): "Criar proposto" mostra onde está o custo do Atual e deixa aplicar sugestões já na criação.
import type { ResumoCenario } from "./custos.ts";
import { rankingCusto } from "./custos.ts";
import { criarProposto } from "./operacoes.ts";
import { aplicarSugestao, type Sugestao } from "./sugestoes.ts";
import type { Fluxo } from "./tipos.ts";

export type LinhaCusto = { id: string; nome: string; mensal: number; pct: number };

/** Atividades mais caras do Atual (subprocessos ficam de fora: o ranking aqui é de atividades), com % do total das atividades. */
export function topoDeCusto(r: ResumoCenario, n = 5): LinhaCusto[] {
  const ativ = rankingCusto(r).filter((i) => i.tipo === "atividade");
  const total = ativ.reduce((s, i) => s + i.mensal, 0);
  return ativ.slice(0, n).map((i) => ({ id: i.id, nome: i.nome, mensal: i.mensal, pct: total > 0 ? Math.round((i.mensal / total) * 100) : 0 }));
}

/** Marca/desmarca uma sugestão; duas sugestões da mesma atividade não valem juntas (a nova substitui a anterior). */
export function alternarSugestao(marcadas: ReadonlySet<string>, todas: Sugestao[], id: string): Set<string> {
  const prox = new Set(marcadas);
  if (prox.has(id)) { prox.delete(id); return prox; }
  const alvo = todas.find((s) => s.id === id);
  if (!alvo) return prox;
  for (const s of todas) if (s.noId === alvo.noId) prox.delete(s.id);
  prox.add(id);
  return prox;
}

export function economiaDasMarcadas(marcadas: ReadonlySet<string>, todas: Sugestao[]): number {
  return todas.filter((s) => marcadas.has(s.id)).reduce((t, s) => t + s.economiaMensal, 0);
}

/** Cria o Proposto (cópia do Atual, rascunho) e aplica as sugestões marcadas. Sem marcadas = exatamente o criarProposto de sempre. */
export function criarPropostoComSugestoes(fluxo: Fluxo, aplicar: Sugestao[]): Fluxo {
  return aplicar.reduce((f, s) => aplicarSugestao(f, s), criarProposto(fluxo));
}
