import { custoHoraEfetivo } from "./custos.ts";
import { brl } from "./i18n/formato.ts";
import { t } from "./i18n/index.ts";
import { custoRecurso, rotuloTipoRecurso, tiposDoCliente, type CustoRecurso } from "./recursos.ts";
import type { Cargo, Cliente, EtapaData, Recurso, Sistema } from "./tipos.ts";

// v0.5.10 — Composição da caixa: tudo o que pertence a uma atividade, nos três eixos do cadastro.
//   Gente    — quem executa (responsável, define o custo/hora) + quem também participa (só informativo);
//   Recursos — com o quê (equipamentos; custo estimado conta 1× no total do fluxo);
//   Sistemas — em qual ferramenta (mensalidade 1× no fluxo; custo por uso entra na atividade).
// A face da caixa continua limpa: isto alimenta o painel da atividade e o tooltip do canvas.
// Vínculos a itens excluídos do cadastro são ignorados (nunca aparecem como "fantasmas").

export type PapelGente = "responsavel" | "envolvido";

export type ItemGente = { cargo: Cargo; papel: PapelGente };
export type ItemRecurso = { recurso: Recurso; tipo: string; custo: CustoRecurso };

export type NivelComplexidade = "vazia" | "simples" | "moderada" | "alta";

export type ComposicaoAtividade = {
  gente: ItemGente[];
  recursos: ItemRecurso[];
  sistemas: Sistema[];
  contagem: { gente: number; recursos: number; sistemas: number; total: number };
  /** Custo/hora do responsável (ou manual) — o que vale no custo da atividade. */
  custoHora: number;
  /** Soma do custo estimado (R$/mês) dos recursos completos: informativo, conta 1× no fluxo. */
  recursosMensal: number;
  /** Soma da mensalidade dos sistemas: informativo, conta 1× no fluxo. */
  sistemasMensal: number;
  nivel: NivelComplexidade;
};

/** Regra simples e explicável: nº de vínculos (cargos + recursos + sistemas). */
export function nivelComplexidade(total: number): NivelComplexidade {
  if (total <= 0) return "vazia";
  if (total <= 2) return "simples";
  if (total <= 4) return "moderada";
  return "alta";
}

export const ROTULO_NIVEL: Record<NivelComplexidade, string> = {
  get vazia() { return t("nivel.vazia"); },
  get simples() { return t("nivel.simples"); },
  get moderada() { return t("nivel.moderada"); },
  get alta() { return t("nivel.alta"); },
};

export const REGRA_NIVEL = "Complexidade = nº de vínculos da caixa (cargos + equipamentos + sistemas): até 2 simples, 3–4 moderada, 5+ alta.";

const unicos = (ids: readonly string[] | undefined) => [...new Set(ids ?? [])];

/** Cargos que participam além do responsável, sem repetir o responsável e sem ids órfãos. */
export function envolvidosValidos(d: Pick<EtapaData, "cargoId" | "envolvidosIds">, cargos: Cargo[]): Cargo[] {
  const ids = unicos(d.envolvidosIds).filter((id) => id !== d.cargoId);
  return ids.map((id) => cargos.find((c) => c.id === id)).filter((c): c is Cargo => !!c);
}

export function composicaoAtividade(
  d: Pick<EtapaData, "cargoId" | "custoHoraManual" | "envolvidosIds" | "recursoIds" | "sistemaIds">,
  cliente: Pick<Cliente, "cargos" | "sistemas" | "recursos" | "tiposRecurso">,
): ComposicaoAtividade {
  const responsavel = d.cargoId ? (cliente.cargos.find((c) => c.id === d.cargoId) ?? null) : null;
  const gente: ItemGente[] = [
    ...(responsavel ? [{ cargo: responsavel, papel: "responsavel" as const }] : []),
    ...envolvidosValidos(d, cliente.cargos).map((cargo) => ({ cargo, papel: "envolvido" as const })),
  ];
  const tipos = tiposDoCliente(cliente);
  const recursos: ItemRecurso[] = unicos(d.recursoIds)
    .map((id) => (cliente.recursos ?? []).find((r) => r.id === id))
    .filter((r): r is Recurso => !!r)
    .map((recurso) => ({ recurso, tipo: rotuloTipoRecurso(recurso, tipos), custo: custoRecurso(recurso) }));
  const ids = unicos(d.sistemaIds);
  const sistemas = cliente.sistemas.filter((s) => ids.includes(s.id));
  const total = gente.length + recursos.length + sistemas.length;
  return {
    gente,
    recursos,
    sistemas,
    contagem: { gente: gente.length, recursos: recursos.length, sistemas: sistemas.length, total },
    custoHora: custoHoraEfetivo({ cargoId: d.cargoId, custoHoraManual: d.custoHoraManual }, cliente.cargos).valor,
    recursosMensal: recursos.reduce((s, r) => s + (r.custo.estado === "completo" ? r.custo.mensal : 0), 0),
    sistemasMensal: sistemas.reduce((s, x) => s + (Number.isFinite(x.custoMensal) && x.custoMensal > 0 ? x.custoMensal : 0), 0),
    nivel: nivelComplexidade(total),
  };
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Linha de leitura imediata: "2 cargos · 1 recurso · 3 sistemas". */
export function resumoComposicao(c: Pick<ComposicaoAtividade, "contagem">): string {
  const { gente, recursos, sistemas } = c.contagem;
  return [plural(gente, t("comum.cargo"), t("comum.cargos")), plural(recursos, t("comum.equipamento"), t("comum.equipamentos")), plural(sistemas, t("comum.sistema"), t("comum.sistemas"))].join(" · ");
}

/** Recurso no formato do tooltip (mantido desde a v0.5.5): "Empilhadeira (2) ≈ R$ 12.000,00/mês". */
export function textoRecurso(r: ItemRecurso): string {
  return `${r.recurso.nome} (${r.recurso.quantidade})${r.custo.estado === "completo" ? ` ≈ ${brl(r.custo.mensal)}${t("unidade.porMes")}` : ""}`;
}

/**
 * Tooltip da caixa no canvas: o mesmo trio do painel, em linhas curtas. Eixos vazios não aparecem
 * (exceto a linha de resumo, que sempre mostra as três contagens).
 */
export function tooltipComposicao(nome: string, c: ComposicaoAtividade): string {
  const linhas = [nome, resumoComposicao(c)];
  if (c.gente.length)
    linhas.push(`${t("composicao.gente")}: ${c.gente.map((g) => (g.papel === "responsavel" ? `${g.cargo.nome} (${t("composicao.responsavel")})` : g.cargo.nome)).join(", ")}`);
  if (c.recursos.length) linhas.push(`${t("composicao.equipamentos")}: ${c.recursos.map(textoRecurso).join(", ")} (${t("composicao.contaUmaVez")})`);
  if (c.sistemas.length) linhas.push(`${t("card.sistemas")}: ${c.sistemas.map((s) => s.nome).join(", ")}`);
  linhas.push(t("composicao.dicaClique"));
  return linhas.join("\n");
}

/** Liga/desliga um id numa lista de vínculos (sem duplicar). */
export function alternarVinculo(lista: readonly string[] | undefined, id: string, ligado: boolean): string[] {
  const base = unicos(lista).filter((x) => x !== id);
  return ligado ? [...base, id] : base;
}
