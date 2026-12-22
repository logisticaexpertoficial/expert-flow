// A1 (v0.7.x) — "Fase" é o rótulo de interface do nó interno `raia` (id, type, CSS e testids continuam raia*).
// Aqui ficam só funções puras de apresentação: nome padrão, consolidado do cabeçalho, delta Atual × Proposto
// e o que esconder quando a fase está recolhida. Nenhuma regra de custo nova: o cabeçalho soma custoEtapa()
// das atividades atribuídas à fase (custo direto = gente + uso de sistema), exatamente como antes.
import { tamanhoNo, tipoDoNo } from "./elementos.ts";
import { custoEtapa, situacaoCusto, type ContextoCusto } from "./custos.ts";
import type { Cenario, EtapaNode } from "./tipos.ts";

export { nomeNovaFase } from "./elementos.ts";

/** Consolidado do cabeçalho da fase (só atividades atribuídas a ela por atribuirRaias). */
export type RollupFase = {
  /** Soma do custo direto/mês das atividades (mesmo valor dos cards). */
  mensal: number;
  incompletas: number;
  /** Soma do tempo das atividades em uma execução (sem paralelismo). */
  cicloMinutos: number;
  atividades: number;
};

export function rollupFases(cenario: Cenario, ctx: ContextoCusto): Map<string, RollupFase> {
  const m = new Map<string, RollupFase>();
  for (const n of cenario.nodes) {
    if (tipoDoNo(n) !== "etapa" || typeof n.raiaId !== "string") continue;
    const c = custoEtapa(n, ctx);
    const r = m.get(n.raiaId) ?? { mensal: 0, incompletas: 0, cicloMinutos: 0, atividades: 0 };
    r.mensal += c.mensal;
    r.cicloMinutos += Number.isFinite(n.data.tempoMinutos) && n.data.tempoMinutos > 0 ? n.data.tempoMinutos : 0;
    r.atividades += 1;
    if (situacaoCusto(c).estado !== "completo") r.incompletas += 1;
    m.set(n.raiaId, r);
  }
  return m;
}

/**
 * Delta por fase no Proposto: custo direto do Proposto − do Atual, casando a fase pelo id
 * (o Proposto nasce como cópia do Atual e mantém os ids). Negativo = economia.
 * Fase que só existe no Proposto fica sem delta (não há base de comparação).
 */
export function deltaFases(atual: Cenario, proposto: Cenario, ctx: ContextoCusto): Map<string, number> {
  const a = rollupFases(atual, ctx);
  const p = rollupFases(proposto, ctx);
  const idsAtual = new Set(atual.nodes.filter((n) => tipoDoNo(n) === "raia").map((n) => n.id));
  const out = new Map<string, number>();
  for (const n of proposto.nodes) {
    if (tipoDoNo(n) !== "raia" || !idsAtual.has(n.id)) continue;
    out.set(n.id, (p.get(n.id)?.mensal ?? 0) - (a.get(n.id)?.mensal ?? 0));
  }
  return out;
}

/** Altura (px no desenho) da fase recolhida: só o cabeçalho. */
export const ALTURA_FASE_RECOLHIDA = 64;

function centroDentro(raia: EtapaNode, n: EtapaNode): boolean {
  const z = tamanhoNo(raia);
  const t = tamanhoNo(n);
  const x = n.position.x + t.largura / 2;
  const y = n.position.y + t.altura / 2;
  return x >= raia.position.x && x <= raia.position.x + z.largura && y >= raia.position.y && y <= raia.position.y + z.altura;
}

/**
 * Ids que ficam ocultos no desenho porque estão dentro de uma fase recolhida (geometria do modelo,
 * inclusive fases internas e o que está nelas). Nó selecionado nunca some (ex.: acabou de ser criado ali).
 * Só apresentação: o modelo não muda.
 */
export function ocultosPorFasesRecolhidas(cenario: Cenario, recolhidas: ReadonlySet<string>): Set<string> {
  const ocultos = new Set<string>();
  if (!recolhidas.size) return ocultos;
  const fases = cenario.nodes.filter((n) => tipoDoNo(n) === "raia" && recolhidas.has(n.id));
  for (const f of fases)
    for (const n of cenario.nodes)
      if (n.id !== f.id && !n.selected && centroDentro(f, n)) ocultos.add(n.id);
  return ocultos;
}
