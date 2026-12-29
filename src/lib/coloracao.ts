import { compararCenarios, type StatusEtapa } from "./comparativo.ts";
import { atividadesDoCenario, custoEtapa, situacaoCusto, type ContextoCusto } from "./custos.ts";
import { t } from "./i18n/index.ts";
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
  "so-atual": { get rotulo() { return t("marca.soAtual"); }, get descricao() { return t("marca.soAtual.descricao"); }, cor: "#e11d48" },
  "so-proposto": { get rotulo() { return t("marca.soProposto"); }, get descricao() { return t("marca.soProposto.descricao"); }, cor: "#0d9488" },
  alterada: { get rotulo() { return t("marca.alterada"); }, get descricao() { return t("marca.alterada.descricao"); }, cor: "#d97706" },
  igual: { get rotulo() { return t("marca.igual"); }, get descricao() { return t("marca.igual.descricao"); }, cor: "#94a3b8" },
  rascunho: { get rotulo() { return t("marca.rascunho"); }, get descricao() { return t("marca.rascunho.descricao"); }, cor: "#f59e0b" },
  oportunidade: { get rotulo() { return t("marca.oportunidade"); }, get descricao() { return t("marca.oportunidade.descricao", { n: PONTUACAO_OPORTUNIDADE }); }, cor: "#ca8a04" },
};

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
  get "so-atual"() { return t("cor.soAtual"); },
  get "so-proposto"() { return t("cor.soProposto"); },
  get alterada() { return t("cor.alterada"); },
  get pendente() { return t("cor.pendente"); },
};

/** Rótulo e explicação do valor da face do card (custo direto da atividade). */
export const ROTULO_CUSTO_CARD = "Custo direto";
export const REGRA_CUSTO_CARD = "Custo direto = pessoas (tempo × frequência × R$/h) + uso de sistemas. Equipamentos e mensalidade dos sistemas contam 1× no fluxo, fora do cartão.";

// Bloco 2 — Legenda dos pontos coloridos, visível no desenho (só as marcas que aparecem nos cards abertos).
export type MarcaVisivel = "pendente" | "so-atual" | "so-proposto" | "alterada" | "oportunidade" | "sugestao";

/** Itens da legenda dos pontos: cor, forma e texto curto. Mesmas cores dos cards (INFO_MARCA / ponto âmbar). */
export const LEGENDA_PONTOS: Record<MarcaVisivel, { rotulo: string; cor: string; forma: "ponto" | "raio" | "brilho" }> = {
  pendente: { get rotulo() { return t("ponto.pendente"); }, cor: "#fbbf24", forma: "ponto" },
  "so-atual": { get rotulo() { return t("ponto.soAtual"); }, cor: INFO_MARCA["so-atual"].cor, forma: "ponto" },
  "so-proposto": { get rotulo() { return t("ponto.soProposto"); }, cor: INFO_MARCA["so-proposto"].cor, forma: "ponto" },
  alterada: { get rotulo() { return t("ponto.alterada"); }, cor: INFO_MARCA.alterada.cor, forma: "ponto" },
  oportunidade: { get rotulo() { return t("ponto.oportunidade"); }, cor: INFO_MARCA.oportunidade.cor, forma: "raio" },
  sugestao: { get rotulo() { return t("ponto.sugestao"); }, cor: "#1d4ed8", forma: "brilho" },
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
