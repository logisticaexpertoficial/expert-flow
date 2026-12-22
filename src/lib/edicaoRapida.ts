import { alternarVinculo } from "./composicao.ts";
import type { Cargo, Cliente, EtapaData } from "./tipos.ts";

/**
 * v0.5.11 — Edição rápida (duplo clique): regras puras dos campos compactos.
 * - Cargo: o R$/h vem do cadastro de Gente; a edição rápida nunca grava sobrescrita de custo/hora.
 * - Recurso / Sistema: multi-vínculo num select compacto (escolher alterna o vínculo).
 */

/** Parcial a gravar ao trocar o cargo na edição rápida. Nunca cria `custoHoraManual`. */
export function parcialCargoRapido(cargoId: string | null): Partial<EtapaData> {
  // Com cargo: herda a taxa do cadastro (remove sobrescrita antiga). Sem cargo: só desvincula.
  return cargoId ? { cargoId, custoHoraManual: null } : { cargoId: null };
}

export type TaxaExibida = { valor: number | null; origem: "cargo" | "manual" | "nenhuma" };

/** R$/h somente leitura mostrado na edição rápida. */
export function taxaExibida(d: Pick<EtapaData, "cargoId" | "custoHoraManual">, cargos: Cargo[]): TaxaExibida {
  if (d.custoHoraManual !== null && d.custoHoraManual !== undefined) return { valor: d.custoHoraManual, origem: "manual" };
  const cargo = d.cargoId ? cargos.find((c) => c.id === d.cargoId) : undefined;
  return cargo ? { valor: cargo.custoHora, origem: "cargo" } : { valor: null, origem: "nenhuma" };
}

/** Texto do select fechado: "— nenhum —", "Empilhadeira" ou "Empilhadeira +2". */
export function resumoVinculos(nomes: string[], vazio = "— nenhum —"): string {
  if (nomes.length === 0) return vazio;
  return nomes.length === 1 ? nomes[0] : `${nomes[0]} +${nomes.length - 1}`;
}

/** Ids vinculados que ainda existem no cadastro, na ordem do vínculo. */
export function vinculadosValidos<T extends { id: string }>(ids: readonly string[] | undefined, cadastro: T[]): T[] {
  const mapa = new Map(cadastro.map((x) => [x.id, x]));
  return [...new Set(ids ?? [])].map((id) => mapa.get(id)).filter((x): x is T => !!x);
}

/** Escolher uma opção no select alterna o vínculo (liga se não estava; desliga se estava). */
export function alternarPeloSelect(ids: readonly string[] | undefined, id: string): string[] {
  return alternarVinculo(ids, id, !(ids ?? []).includes(id));
}

// ---------------------------------------------------------------------------------------------
// v0.5.12 — Edição rápida em 3 quadrados (Gente | Recursos | Sistemas), na linguagem da Composição.
// Clicar num quadrado seleciona o eixo e abre o picker compacto dele; 2º clique fecha.
// 4º quadrado: Modo de execução (Manual/Híbrida/Sistema/Automática) — mesma lógica, escolha única.
// O modo continua também no painel da atividade.

export type EixoRapido = "gente" | "recursos" | "sistemas";

/** O que um quadrado da edição rápida abre: um eixo da composição ou o modo de execução. */
export type PickerRapido = EixoRapido | "modo";

export const ORDEM_QUADRADOS_RAPIDOS: readonly PickerRapido[] = ["gente", "recursos", "sistemas", "modo"];

export const ORDEM_EIXOS_RAPIDOS: readonly EixoRapido[] = ["gente", "recursos", "sistemas"];

export const NOME_EIXO_RAPIDO: Record<EixoRapido, string> = { gente: "Gente", recursos: "Recursos", sistemas: "Sistemas" };

export type QuadradoRapido = {
  id: EixoRapido;
  /** Nº de vínculos válidos (Gente = responsável + envolvidos, igual à Composição). */
  n: number;
  /** Nomes vinculados, na ordem (responsável primeiro). */
  nomes: string[];
  /** Itens disponíveis no cadastro do cliente para esse eixo. */
  cadastrados: number;
};

type Cad = Pick<Cliente, "cargos" | "recursos" | "sistemas">;

/** Os 3 quadrados da edição rápida, a partir da atividade e do cadastro do cliente. */
export function quadradosRapidos(
  d: Pick<EtapaData, "cargoId" | "envolvidosIds" | "recursoIds" | "sistemaIds">,
  cliente: Cad,
): QuadradoRapido[] {
  const responsavel = d.cargoId ? cliente.cargos.find((c) => c.id === d.cargoId) : undefined;
  const envolvidos = vinculadosValidos(
    (d.envolvidosIds ?? []).filter((id) => id !== d.cargoId),
    cliente.cargos,
  );
  const gente = [...(responsavel ? [responsavel] : []), ...envolvidos].map((c) => c.nome);
  const recursos = vinculadosValidos(d.recursoIds, cliente.recursos ?? []).map((r) => r.nome);
  const sistemas = vinculadosValidos(d.sistemaIds, cliente.sistemas).map((s) => s.nome);
  return [
    { id: "gente", n: gente.length, nomes: gente, cadastrados: cliente.cargos.length },
    { id: "recursos", n: recursos.length, nomes: recursos, cadastrados: (cliente.recursos ?? []).length },
    { id: "sistemas", n: sistemas.length, nomes: sistemas, cadastrados: cliente.sistemas.length },
  ];
}

/** Clique no quadrado: seleciona o eixo; clicar de novo no mesmo fecha o picker. */
export function alternarEixoRapido(atual: PickerRapido | null, clicado: PickerRapido): PickerRapido | null {
  return atual === clicado ? null : clicado;
}

/**
 * v0.5.13 — Legenda do quadrado: sempre o nome do eixo (Gente / Recursos / Sistemas).
 * O que está vinculado aparece só depois do clique, no picker (e no tooltip). A face fica limpa.
 */
export function legendaQuadrado(q: Pick<QuadradoRapido, "id">): string {
  return NOME_EIXO_RAPIDO[q.id];
}

/** v0.5.13 — Rótulo fixo do 4º quadrado. O modo atual aparece só pelo ícone; o texto, no picker. */
export const ROTULO_QUADRADO_MODO = "Modo";

// ---------------------------------------------------------------------------------------------
// v0.6.0 — Gente multi na edição rápida: responsável (define o R$/h) + envolvidos (informativos).
// Regra do clique numa pessoa do picker:
//  - sem responsável → a pessoa vira a responsável;
//  - já é envolvida → sai da atividade;
//  - é a responsável → sai, e o 1º envolvido (válido) é promovido a responsável;
//  - caso contrário → entra como envolvida.
// "Tornar responsável" troca os papéis: o antigo responsável passa a envolvido.
// Nunca grava sobrescrita de custo/hora (a taxa vem do cadastro do novo responsável).

export type PapelRapido = "responsavel" | "envolvido" | null;

type DadosGente = Pick<EtapaData, "cargoId" | "envolvidosIds">;

export function papelRapido(d: DadosGente, cargoId: string): PapelRapido {
  if (d.cargoId === cargoId) return "responsavel";
  return (d.envolvidosIds ?? []).includes(cargoId) ? "envolvido" : null;
}

/** Clique numa pessoa do picker Gente (multi). `cargos` filtra envolvidos que não existem mais. */
export function alternarPessoaRapido(d: DadosGente, cargoId: string, cargos?: readonly Pick<Cargo, "id">[]): Partial<EtapaData> {
  const env = [...new Set(d.envolvidosIds ?? [])].filter((x) => x !== d.cargoId);
  const papel = papelRapido(d, cargoId);
  if (papel === "envolvido") return { envolvidosIds: env.filter((x) => x !== cargoId) };
  if (papel === "responsavel") {
    const existe = (x: string) => !cargos || cargos.some((c) => c.id === x);
    const promovido = env.find(existe) ?? null;
    if (!promovido) return { ...parcialCargoRapido(null), envolvidosIds: env };
    return { ...parcialCargoRapido(promovido), envolvidosIds: env.filter((x) => x !== promovido) };
  }
  if (!d.cargoId) return { ...parcialCargoRapido(cargoId), envolvidosIds: env };
  return { envolvidosIds: [...env, cargoId] };
}

/** Torna a pessoa responsável; o responsável anterior (se houver) vira o 1º envolvido. */
export function tornarResponsavelRapido(d: DadosGente, cargoId: string): Partial<EtapaData> {
  if (d.cargoId === cargoId) return {};
  const env = [...new Set(d.envolvidosIds ?? [])].filter((x) => x !== cargoId && x !== d.cargoId);
  return { ...parcialCargoRapido(cargoId), envolvidosIds: d.cargoId ? [d.cargoId, ...env] : env };
}

/** Dica do cabeçalho de cada picker (todos os eixos aceitam vários). */
export const DICA_PICKER_RAPIDO: Record<EixoRapido, string> = {
  gente: "Vários · ★ responsável define o R$/h",
  recursos: "Vários · clique para vincular / desvincular",
  sistemas: "Vários · clique para vincular / desvincular",
};
