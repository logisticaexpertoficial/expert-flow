// Modelos do relatório (F6): o mesmo conteúdo, recortado para quem lê.
//  - estratégico: diretoria (vale a pena? quanto? com que risco?) — enxuto, sem taxas R$/h por cargo;
//  - tático: gerência/coordenação — o relatório completo de trabalho (padrão, igual ao de sempre);
//  - operacional: quem executa — fluxo, tempos e horas, SEM valores em R$ (visão em horas);
//  - personalizado: parte de um modelo e liga/desliga seções.
// Puro: só decide o que entra. Nada aqui calcula ou altera custos.

export type SecaoRelatorio = "capa" | "sumario" | "oportunidades" | "atencao" | "fluxoAtual" | "custosAtual" | "fluxoProposto" | "custosProposto" | "comparativo" | "premissas";
export type ModeloRelatorio = "estrategico" | "tatico" | "operacional" | "personalizado";

export const SECOES: { id: SecaoRelatorio; rotulo: string; precisaProposto?: boolean }[] = [
  { id: "capa", rotulo: "Capa" },
  { id: "sumario", rotulo: "Sumário executivo" },
  { id: "oportunidades", rotulo: "Oportunidades priorizadas" },
  { id: "atencao", rotulo: "Pontos de atenção" },
  { id: "fluxoAtual", rotulo: "Fluxo atual (desenho)" },
  { id: "custosAtual", rotulo: "Custos do cenário atual" },
  { id: "fluxoProposto", rotulo: "Fluxo proposto (desenho)", precisaProposto: true },
  { id: "custosProposto", rotulo: "Custos do cenário proposto", precisaProposto: true },
  { id: "comparativo", rotulo: "Comparativo por atividade", precisaProposto: true },
  { id: "premissas", rotulo: "Premissas e metodologia" },
];

export function tituloCenariosRelatorio(temProposto: boolean): string {
  return temProposto ? "Atual × Proposto" : "Atual";
}

export const TODAS_SECOES: SecaoRelatorio[] = SECOES.map((s) => s.id);

export const ROTULO_MODELO: Record<ModeloRelatorio, string> = {
  estrategico: "Estratégico",
  tatico: "Tático",
  operacional: "Operacional",
  personalizado: "Personalizado",
};

export const DESCRICAO_MODELO: Record<ModeloRelatorio, string> = {
  estrategico: "Diretoria: economia, horas liberadas, oportunidades e riscos. Enxuto, sem desenho detalhado nem R$/h por cargo.",
  tatico: "Gerência e coordenação: o relatório completo, com fluxos, custos por atividade e comparativo.",
  operacional: "Quem executa: fluxo, tempos e horas por mês, sem nenhum valor em R$.",
  personalizado: "Escolha as seções (parte do Tático).",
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
