// Modelos do relatório (F6): o mesmo conteúdo, recortado para quem lê.
//  - estratégico: diretoria (vale a pena? quanto? com que risco?) — enxuto, sem taxas R$/h por cargo;
//  - tático: gerência/coordenação — o relatório completo de trabalho (padrão, igual ao de sempre);
//  - operacional: quem executa — fluxo, tempos e horas, SEM valores em R$ (visão em horas);
//  - personalizado: parte de um modelo e liga/desliga seções.
// Puro: só decide o que entra. Nada aqui calcula ou altera custos.
import { t as tr } from "./i18n/index.ts";

export type SecaoRelatorio = "capa" | "sumario" | "oportunidades" | "atencao" | "fluxoAtual" | "custosAtual" | "fluxoProposto" | "custosProposto" | "comparativo" | "premissas";
export type ModeloRelatorio = "estrategico" | "tatico" | "operacional" | "personalizado";

/** O rótulo é lido na hora de mostrar, no idioma ativo. */
const secao = (id: SecaoRelatorio, precisaProposto?: boolean) => ({
  id,
  get rotulo(): string { return tr(`secao.${id}`); },
  ...(precisaProposto ? { precisaProposto } : {}),
});

export const SECOES: { id: SecaoRelatorio; readonly rotulo: string; precisaProposto?: boolean }[] = [
  secao("capa"),
  secao("sumario"),
  secao("oportunidades"),
  secao("atencao"),
  secao("fluxoAtual"),
  secao("custosAtual"),
  secao("fluxoProposto", true),
  secao("custosProposto", true),
  secao("comparativo", true),
  secao("premissas"),
];

export function tituloCenariosRelatorio(temProposto: boolean): string {
  return temProposto ? tr("comum.atualXProposto") : tr("comum.atual");
}

export const TODAS_SECOES: SecaoRelatorio[] = SECOES.map((s) => s.id);

export const ROTULO_MODELO: Readonly<Record<ModeloRelatorio, string>> = {
  get estrategico() { return tr("modeloRelatorio.estrategico"); },
  get tatico() { return tr("modeloRelatorio.tatico"); },
  get operacional() { return tr("modeloRelatorio.operacional"); },
  get personalizado() { return tr("modeloRelatorio.personalizado"); },
};

export const DESCRICAO_MODELO: Readonly<Record<ModeloRelatorio, string>> = {
  get estrategico() { return tr("modeloRelatorio.estrategicoTexto"); },
  get tatico() { return tr("modeloRelatorio.taticoTexto"); },
  get operacional() { return tr("modeloRelatorio.operacionalTexto"); },
  get personalizado() { return tr("modeloRelatorio.personalizadoTexto"); },
};

const ESTRATEGICO: SecaoRelatorio[] = ["capa", "sumario", "oportunidades", "atencao", "premissas"];

export type EscolhaRelatorio = { modelo: ModeloRelatorio; secoes: SecaoRelatorio[] };

export const ESCOLHA_PADRAO: EscolhaRelatorio = { modelo: "tatico", secoes: TODAS_SECOES };

/** Seções do modelo. O operacional usa outra visão (em horas), então não tem lista de seções do relatório em R$. */
export function secoesDoModelo(modelo: ModeloRelatorio, personalizadas: readonly SecaoRelatorio[] = TODAS_SECOES): SecaoRelatorio[] {
  if (modelo === "estrategico") return [...ESTRATEGICO];
  if (modelo === "personalizado") return TODAS_SECOES.filter((s) => personalizadas.includes(s));
  return [...TODAS_SECOES];
}

/** O modelo só mostra taxas R$/h por cargo na metodologia quando é tático ou personalizado. */
export const mostraTaxasPorCargo = (modelo: ModeloRelatorio) => modelo === "tatico" || modelo === "personalizado";

/**
 * Regras que protegem o leitor:
 *  - "Pontos de atenção" não pode sumir enquanto houver custo incompleto (total subestimado sem ressalva é enganoso);
 *  - seções do Proposto só existem se há Proposto.
 */
export function secoesVisiveis(secoes: readonly SecaoRelatorio[], op: { temProposto: boolean; temPendencias: boolean }): Set<SecaoRelatorio> {
  const v = new Set(secoes);
  if (op.temPendencias) v.add("atencao");
  if (!op.temProposto) for (const s of SECOES) if (s.precisaProposto) v.delete(s.id);
  return v;
}

/** Leitura tolerante do que foi guardado no navegador (nunca confia no formato). */
export function lerEscolha(bruto: unknown): EscolhaRelatorio {
  if (!bruto || typeof bruto !== "object") return ESCOLHA_PADRAO;
  const o = bruto as { modelo?: unknown; secoes?: unknown };
  const modelo = (["estrategico", "tatico", "operacional", "personalizado"] as const).find((m) => m === o.modelo) ?? "tatico";
  const secoes = Array.isArray(o.secoes) ? TODAS_SECOES.filter((s) => (o.secoes as unknown[]).includes(s)) : TODAS_SECOES;
  return { modelo, secoes };
}
