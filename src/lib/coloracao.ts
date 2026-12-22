import { compararCenarios, type StatusEtapa } from "./comparativo.ts";
import { atividadesDoCenario, custoEtapa, situacaoCusto, type ContextoCusto } from "./custos.ts";
import { oportunidades } from "./oportunidades.ts";
import type { Fluxo, NomeCenario } from "./tipos.ts";

// Coloração condicional dos cards: marcas sutis (ponto/borda) para ler o fluxo sem abrir painéis.

export type Presenca = "so-atual" | "so-proposto" | "alterada" | "igual";

export type ClasseCor = {
  /** Comparação com o outro cenário (null quando não há Proposto). */
  presenca: Presenca | null;
  /** Dados de custo incompletos (rascunho). */
  rascunho: boolean;
  /** Entre as maiores oportunidades de automação (pontuação ≥ PONTUACAO_OPORTUNIDADE). */
  oportunidade: boolean;
};

export const PONTUACAO_OPORTUNIDADE = 60;

const PRESENCA: Record<StatusEtapa, Presenca> = {
  removida: "so-atual",
  nova: "so-proposto",
  alterada: "alterada",
  igual: "igual",
};

/** Legenda (ordem de exibição) — cores discretas, nenhuma conflita com as cores de modo. */
export const INFO_MARCA = {
  "so-atual": { rotulo: "Só no Atual", descricao: "Sai no Proposto (removida).", cor: "#e11d48" },
  "so-proposto": { rotulo: "Só no Proposto", descricao: "Atividade nova no Proposto.", cor: "#0d9488" },
  alterada: { rotulo: "Alterada", descricao: "Existe nos dois cenários, com mudanças.", cor: "#d97706" },
  igual: { rotulo: "Nos dois", descricao: "Igual no Atual e no Proposto.", cor: "#94a3b8" },
  rascunho: { rotulo: "Rascunho", descricao: "Custo incompleto: ponto âmbar no lugar do valor.", cor: "#f59e0b" },
  oportunidade: { rotulo: "Oportunidade", descricao: `Manual/Híbrida com pontuação de automação ≥ ${PONTUACAO_OPORTUNIDADE}.`, cor: "#ca8a04" },
} as const;

export function classificarAtividades(fluxo: Fluxo, aberto: NomeCenario, ctx: ContextoCusto,
  deltasProposto?: ReadonlyMap<string, { status: StatusEtapa }>): Map<string, ClasseCor> {
  const cenario = aberto === "proposto" && fluxo.proposto ? fluxo.proposto : fluxo.atual;
  const comp = fluxo.proposto && !deltasProposto ? compararCenarios(fluxo.atual, fluxo.proposto, ctx) : null;
  const status = new Map(comp?.etapas.map((e) => [e.id, e.status]) ?? []);
  const ops = new Set(
    oportunidades(cenario, ctx)
      .filter((o) => o.pontuacao >= PONTUACAO_OPORTUNIDADE && situacaoCusto(o).estado === "completo")
      .map((o) => o.id),
  );
  const mapa = new Map<string, ClasseCor>();
  for (const n of atividadesDoCenario(cenario)) {
    // No Proposto, o mapa de diferenças já contém todas as novas e alteradas.
    const s = deltasProposto ? deltasProposto.get(n.id)?.status ?? "igual" : status.get(n.id);
    mapa.set(n.id, {
      presenca: s ? PRESENCA[s] : null,
      rascunho: situacaoCusto(custoEtapa(n, ctx)).estado !== "completo",
      oportunidade: ops.has(n.id),
    });
  }
  return mapa;
}

// A4 — Legenda das marcas do card (só tooltip; nada de texto permanente na face).
/** Nome da cor em PT-BR, na mesma ordem da legenda. */
export const COR_MARCA = {
  "so-atual": "vermelho",
  "so-proposto": "verde-azulado",
  alterada: "laranja",
  pendente: "âmbar",
} as const;

/** Rótulo e explicação do valor da face do card (custo direto da atividade). */
export const ROTULO_CUSTO_CARD = "Custo direto";
export const REGRA_CUSTO_CARD = "Custo direto = pessoas (tempo × frequência × R$/h) + uso de sistemas. Recursos e mensalidade dos sistemas contam 1× no fluxo, fora do card.";

/** Legenda completa do card, para o tooltip: borda = modo; pontos e ícones conforme INFO_MARCA. */
export function legendaCard(modoRotulo?: string): string {
  return [
    "Legenda do card",
    `Cor da borda e do fundo: modo de execução${modoRotulo ? ` (este: ${modoRotulo})` : ""}.`,
    "Selo com iniciais: cargo responsável (cor conforme cadastro Gente).",
    `Ponto ${COR_MARCA.pendente} no lugar do valor: custo incompleto (rascunho).`,
    `Ponto ${COR_MARCA["so-atual"]}: ${INFO_MARCA["so-atual"].rotulo.toLowerCase()} · ${COR_MARCA["so-proposto"]}: ${INFO_MARCA["so-proposto"].rotulo.toLowerCase()} · ${COR_MARCA.alterada}: ${INFO_MARCA.alterada.rotulo.toLowerCase()}.`,
    `Raio: ${INFO_MARCA.oportunidade.rotulo.toLowerCase()} (${INFO_MARCA.oportunidade.descricao.replace(/\.$/, "").toLowerCase()}).`,
    "Brilho roxo: sugestão de automação aplicada.",
  ].join("\n");
}


// Bloco 2 — Legenda dos pontos coloridos, visível no desenho (só as marcas que aparecem nos cards abertos).
export type MarcaVisivel = "pendente" | "so-atual" | "so-proposto" | "alterada" | "oportunidade" | "sugestao";

/** Itens da legenda dos pontos: cor, forma e texto curto. Mesmas cores dos cards (INFO_MARCA / ponto âmbar). */
export const LEGENDA_PONTOS: Record<MarcaVisivel, { rotulo: string; cor: string; forma: "ponto" | "raio" | "brilho" }> = {
  pendente: { rotulo: "Falta dado de custo", cor: "#fbbf24", forma: "ponto" },
  "so-atual": { rotulo: `${INFO_MARCA["so-atual"].rotulo} (sai no Proposto)`, cor: INFO_MARCA["so-atual"].cor, forma: "ponto" },
  "so-proposto": { rotulo: `${INFO_MARCA["so-proposto"].rotulo} (nova)`, cor: INFO_MARCA["so-proposto"].cor, forma: "ponto" },
  alterada: { rotulo: `${INFO_MARCA.alterada.rotulo} vs. outro cenário`, cor: INFO_MARCA.alterada.cor, forma: "ponto" },
  oportunidade: { rotulo: "Oportunidade de automação", cor: INFO_MARCA.oportunidade.cor, forma: "raio" },
  sugestao: { rotulo: "Sugestão aplicada", cor: "#7c3aed", forma: "brilho" },
};

const ORDEM_PONTOS: MarcaVisivel[] = ["pendente", "so-atual", "so-proposto", "alterada", "oportunidade", "sugestao"];

/** Quais marcas aparecem nos cards do cenário aberto (ordem fixa da legenda). */
export function marcasNoDesenho(classes: ReadonlyMap<string, ClasseCor>, comSugestao = false): MarcaVisivel[] {
  const tem = new Set<MarcaVisivel>();
  for (const c of classes.values()) {
    if (c.rascunho) tem.add("pendente");
    if (c.oportunidade) tem.add("oportunidade");
    if (c.presenca && c.presenca !== "igual") tem.add(c.presenca);
  }
  if (comSugestao) tem.add("sugestao");
  return ORDEM_PONTOS.filter((m) => tem.has(m));
}
