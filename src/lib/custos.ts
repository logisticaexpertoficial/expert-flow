import { ehAtividade } from "./elementos.ts";
import { custoRecurso, recursosDoCenario } from "./recursos.ts";
import type {
  Cargo,
  Cenario,
  Cliente,
  EtapaData,
  EtapaNode,
  ModoExecucao,
  Recurso,
  Sistema,
} from "./tipos.ts";

// Regras de custo (exibidas também na tela e no relatório):
// - Pessoas: (tempo em min / 60) × frequência mensal × custo/hora.
// - Custo/hora: valor manual da etapa, se houver; senão o do cargo; senão R$ 0 (etapa "sem custo").
// - Sistemas, custo por uso: R$ por execução × frequência mensal da atividade (entra no custo da etapa).
// - Sistemas, custo mensal: NÃO é rateado entre etapas. O fluxo soma uma vez o valor integral
//   de cada sistema usado por pelo menos uma etapa, e esse valor aparece separado.
// - Subprocessos: pessoas e uso dos fluxos apontados somam integralmente; a mensalidade de
//   cada sistema conta UMA vez no fluxo pai (consolidada com a árvore de subprocessos), mesmo
//   que o sistema apareça no pai e/ou em vários subprocessos (v0.4.1).
// - Equipamentos (Recursos, v0.5.6): custo estimado = quantidade × horas previstas × R$/h.
//   Conta 1× no fluxo para cada recurso vinculado a ao menos uma atividade (pai + subprocessos),
//   sem rateio por atividade — mesma regra da mensalidade de sistemas. O custo mensal digitado
//   no recurso é só insumo do R$/h; nunca é somado de novo.
// - Ano = 12 × mês.

export const MESES_POR_ANO = 12;

export function naoNegativo(v: number | null | undefined): number {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0;
}

/** O que o cálculo precisa saber do cliente. */
export type ContextoCusto = Pick<Cliente, "cargos" | "sistemas"> &
  Partial<Pick<Cliente, "fluxos" | "recursos">>;

export type OrigemCustoHora = "manual" | "cargo" | "sem-custo";

export function custoHoraEfetivo(
  data: Pick<EtapaData, "cargoId" | "custoHoraManual">,
  cargos: Cargo[],
): { valor: number; origem: OrigemCustoHora; cargo: Cargo | null } {
  const cargo = data.cargoId
    ? (cargos.find((c) => c.id === data.cargoId) ?? null)
    : null;
  if (
    data.custoHoraManual !== null &&
    data.custoHoraManual !== undefined &&
    Number.isFinite(data.custoHoraManual)
  ) {
    return {
      valor: naoNegativo(data.custoHoraManual),
      origem: "manual",
      cargo,
    };
  }
  if (cargo)
    return { valor: naoNegativo(cargo.custoHora), origem: "cargo", cargo };
  return { valor: 0, origem: "sem-custo", cargo: null };
}

export type CustoEtapa = {
  id: string;
  nome: string;
  modo: ModoExecucao;
  cargoNome: string | null;
  custoHora: number;
  origemCustoHora: OrigemCustoHora;
  tempoMinutos: number;
  frequenciaMensal: number;
  horasMes: number;
  /** Pessoas + uso de sistemas, por execução. */
  porExecucao: number;
  pessoasMensal: number;
  /** Soma do custo por uso dos sistemas × frequência. */
  usoMensal: number;
  /** Custo direto da etapa: pessoas + uso. */
  mensal: number;
  anual: number;
  sistemas: Sistema[];
};

export function sistemasDaEtapa(
  data: Pick<EtapaData, "sistemaIds">,
  sistemas: Sistema[],
): Sistema[] {
  const ids = data.sistemaIds ?? [];
  return sistemas.filter((s) => ids.includes(s.id));
}

export function custoEtapa(node: EtapaNode, ctx: ContextoCusto): CustoEtapa {
  const d = node.data;
  const tempo = naoNegativo(d.tempoMinutos);
  const freq = naoNegativo(d.frequenciaMensal);
  const ch = custoHoraEfetivo(d, ctx.cargos);
  const sistemas = sistemasDaEtapa(d, ctx.sistemas);
  const pessoasPorExecucao = (tempo / 60) * ch.valor;
  const usoPorExecucao = sistemas.reduce(
    (s, x) => s + naoNegativo(x.custoPorUso),
    0,
  );
  const pessoasMensal = pessoasPorExecucao * freq;
  const usoMensal = usoPorExecucao * freq;
  const mensal = pessoasMensal + usoMensal;
  return {
    id: node.id,
    nome: d.label || "(sem nome)",
    modo: d.modo ?? "manual",
    cargoNome: ch.cargo?.nome ?? null,
    custoHora: ch.valor,
    origemCustoHora: ch.origem,
    tempoMinutos: tempo,
    frequenciaMensal: freq,
    horasMes: (tempo / 60) * freq,
    porExecucao: pessoasPorExecucao + usoPorExecucao,
    pessoasMensal,
    usoMensal,
    mensal,
    anual: mensal * MESES_POR_ANO,
    sistemas,
  };
}

/** O que falta para o custo da atividade ser confiável. */
export type PendenciaCusto = "tempo" | "frequencia" | "custo-hora";

export type SituacaoCusto = {
  /** completo: custo calculável; incompleto: algum dado falta (o valor NÃO é zero de verdade); vazio: nada preenchido. */
  estado: "completo" | "incompleto" | "vazio";
  faltando: PendenciaCusto[];
  /** Texto curto PT-BR para o card/painel, ex.: "Falta custo/hora". */
  texto: string;
};

const NOME_PENDENCIA: Record<PendenciaCusto, string> = {
  tempo: "tempo",
  frequencia: "frequência",
  "custo-hora": "custo/hora",
};

function juntar(itens: string[]): string {
  return itens.length <= 1 ? (itens[0] ?? "") : `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

/**
 * Situação do custo de uma atividade. Regra: nunca parecer "grátis" com dados faltando.
 * - Pessoa (manual/híbrida/sistema, ou automática com tempo): precisa de tempo, frequência e custo/hora > 0.
 * - Automática sem pessoa (tempo 0): precisa de frequência; custo/hora não se aplica.
 */
export function situacaoCusto(c: Pick<CustoEtapa, "modo" | "tempoMinutos" | "frequenciaMensal" | "custoHora">): SituacaoCusto {
  const semPessoa = c.modo === "automatica" && c.tempoMinutos === 0;
  const checagens: [PendenciaCusto, boolean][] = semPessoa
    ? [["frequencia", c.frequenciaMensal > 0]]
    : [
        ["tempo", c.tempoMinutos > 0],
        ["frequencia", c.frequenciaMensal > 0],
        ["custo-hora", c.custoHora > 0],
      ];
  const faltando = checagens.filter(([, ok]) => !ok).map(([p]) => p);
  if (faltando.length === 0) return { estado: "completo", faltando, texto: "" };
  const estado = !semPessoa && faltando.length === checagens.length ? "vazio" : "incompleto";
  return {
    estado,
    faltando,
    texto: estado === "vazio" ? "Sem dados de custo" : `Falta ${juntar(faltando.map((p) => NOME_PENDENCIA[p]))}`,
  };
}

export type ResumoCenario = {
  custosPorModo: Record<ModoExecucao, number>;
  /** Parcela de cada ramo; fluxos compartilhados são atribuídos à primeira visita (com as mensalidades do ramo). */
  subprocessos: {
    id: string;
    nome: string;
    totalMensal: number;
    horasMes: number;
    /** Nós "Subprocesso" deste cenário que apontam para o fluxo. */
    noIds: string[];
    /** Atividades com custo incompleto dentro do subprocesso (árvore inteira). */
    incompletas: number;
  }[];
  /** Quanto os subprocessos acrescentam ao total do pai (já sem mensalidades repetidas). */
  subprocessosMensal: number;
  avisosSubprocessos: string[];
  etapas: CustoEtapa[];
  /** Etapas da mais cara para a mais barata (custo direto). */
  ranking: CustoEtapa[];
  pessoasMensal: number;
  pessoasAnual: number;
  usoMensal: number;
  horasMes: number;
  /** Tempo por execução na árvore inteira, cada fluxo 1×. */
  cicloMinutos: number;
  /** Sistemas usados por ao menos uma etapa deste cenário, contados uma vez cada. */
  sistemas: Sistema[];
  /** Sistemas deste cenário + dos subprocessos (árvore inteira), sem repetição. */
  sistemasConsolidados: Sistema[];
  /** Soma do custo mensal (fixo) dos sistemas consolidados: 1× por sistema. */
  sistemasMensal: number;
  sistemasAnual: number;
  /** v0.5.6: recursos (equipamentos) vinculados a atividades deste cenário. */
  recursos: Recurso[];
  /** Recursos deste cenário + dos subprocessos, sem repetição. */
  recursosConsolidados: Recurso[];
  /** Soma do custo estimado dos recursos consolidados: 1× por recurso. */
  equipamentosMensal: number;
  equipamentosAnual: number;
  /** Recursos consolidados com dado faltando (horas, custo ou referência): total subestimado. */
  recursosIncompletos: Recurso[];
  /** Pessoas + uso + sistemas (fixo) + equipamentos. */
  totalMensal: number;
  totalAnual: number;
  etapasSemCusto: CustoEtapa[];
  /** Atividades com dados de custo faltando (incompletas ou vazias): o total está subestimado. */
  etapasIncompletas: CustoEtapa[];
};

/** Atividades do cenário (Início, Fim, Decisão e Raia não têm custo). */
export function atividadesDoCenario(cenario: Cenario): EtapaNode[] {
  return cenario.nodes.filter(ehAtividade);
}

export function sistemasDoCenario(
  cenario: Cenario,
  sistemas: Sistema[],
): Sistema[] {
  const usados = new Set(
    atividadesDoCenario(cenario).flatMap((n) => n.data.sistemaIds ?? []),
  );
  return sistemas.filter((s) => usados.has(s.id));
}

export function resumoCenario(
  cenario: Cenario,
  ctx: ContextoCusto,
  caminho = new Set<Cenario>(),
  nome?: "atual" | "proposto",
  contabilizados = new Set<Cenario>(caminho),
): ResumoCenario {
  const modoCenario =
    nome ??
    (ctx.fluxos?.some((f) => f.proposto === cenario) ? "proposto" : "atual");
  const visitados = new Set(caminho);
  visitados.add(cenario);
  contabilizados.add(cenario);
  const filhos: ResumoCenario[] = [];
  const subprocessos: ResumoCenario["subprocessos"] = [];
  const avisosSubprocessos: string[] = [];
  const refs = new Set(
    cenario.nodes
      .filter((n) => n.type === "subprocesso")
      .map((n) => n.data.fluxoRefId),
  );
  for (const ref of refs) {
    if (!ref) continue; // Estado vazio: nenhuma contribuição.
    const fluxo = ctx.fluxos?.find((f) => f.id === ref);
    if (!fluxo) {
      avisosSubprocessos.push(
        "Subprocesso sem fluxo válido (excluído ou não selecionado).",
      );
      continue;
    }
    const filho =
      modoCenario === "proposto"
        ? (fluxo.proposto ?? fluxo.atual)
        : fluxo.atual;
    if (visitados.has(filho)) {
      avisosSubprocessos.push("Ciclo de subprocessos ignorado no cálculo.");
      continue;
    }
    // Regra A: o caminho detecta ciclos; o conjunto compartilhado deduplica diamantes.
    if (contabilizados.has(filho)) continue;
    const r = resumoCenario(filho, ctx, visitados, modoCenario, contabilizados);
    filhos.push(r);
    subprocessos.push({
      id: fluxo.id,
      nome: fluxo.nome,
      totalMensal: r.totalMensal,
      horasMes: r.horasMes,
      noIds: cenario.nodes
        .filter((n) => n.type === "subprocesso" && n.data.fluxoRefId === ref)
        .map((n) => n.id),
      incompletas: contarIncompletas(r),
    });
    avisosSubprocessos.push(...r.avisosSubprocessos);
  }
  const etapas = atividadesDoCenario(cenario).map((n) => custoEtapa(n, ctx));
  const pessoasMensal =
    etapas.reduce((s, e) => s + e.pessoasMensal, 0) +
    filhos.reduce((s, f) => s + f.pessoasMensal, 0);
  const usoMensal =
    etapas.reduce((s, e) => s + e.usoMensal, 0) +
    filhos.reduce((s, f) => s + f.usoMensal, 0);
  const usados = sistemasDoCenario(cenario, ctx.sistemas);
  // Mensalidade 1× por sistema na árvore (pai + subprocessos), sem duplicar licenças.
  const idsConsolidados = new Set([
    ...usados.map((s) => s.id),
    ...filhos.flatMap((f) => f.sistemasConsolidados.map((s) => s.id)),
  ]);
  const sistemasConsolidados = ctx.sistemas.filter((s) =>
    idsConsolidados.has(s.id),
  );
  const somaMensal = (lista: Sistema[]) =>
    lista.reduce((s, f) => s + naoNegativo(f.custoMensal), 0);
  const sistemasMensal = somaMensal(sistemasConsolidados);
  const custosPorModo: Record<ModoExecucao, number> = {
    manual: 0,
    hibrida: 0,
    sistema: 0,
    automatica: 0,
  };
  for (const e of etapas) custosPorModo[e.modo] += e.mensal;
  for (const f of filhos)
    for (const modo of Object.keys(custosPorModo) as ModoExecucao[])
      custosPorModo[modo] += f.custosPorModo[modo];
  // Equipamentos: custo estimado 1× por recurso na árvore (pai + subprocessos), como as mensalidades.
  const todosRecursos = ctx.recursos ?? [];
  const recursos = recursosDoCenario(cenario, todosRecursos);
  const idsRecursos = new Set([
    ...recursos.map((r) => r.id),
    ...filhos.flatMap((f) => f.recursosConsolidados.map((r) => r.id)),
  ]);
  const recursosConsolidados = todosRecursos.filter((r) => idsRecursos.has(r.id));
  const somaEquip = (lista: Recurso[]) =>
    lista.reduce((s, r) => s + custoRecurso(r).mensal, 0);
  const equipamentosMensal = somaEquip(recursosConsolidados);
  const totalMensal = pessoasMensal + usoMensal + sistemasMensal + equipamentosMensal;
  const diretoMensal =
    etapas.reduce((s, e) => s + e.mensal, 0) + somaMensal(usados) + somaEquip(recursos);
  const subprocessosMensal = filhos.length ? totalMensal - diretoMensal : 0;
  return {
    custosPorModo,
    subprocessos,
    subprocessosMensal,
    avisosSubprocessos,
    etapas,
    ranking: [...etapas].sort((a, b) => b.mensal - a.mensal),
    pessoasMensal,
    pessoasAnual: pessoasMensal * MESES_POR_ANO,
    usoMensal,
    horasMes:
      etapas.reduce((s, e) => s + e.horasMes, 0) +
      filhos.reduce((s, f) => s + f.horasMes, 0),
    cicloMinutos: etapas.reduce((s, e) => s + e.tempoMinutos, 0) +
      filhos.reduce((s, f) => s + f.cicloMinutos, 0),
    sistemas: usados,
    sistemasConsolidados,
    sistemasMensal,
    sistemasAnual: sistemasMensal * MESES_POR_ANO,
    recursos,
    recursosConsolidados,
    equipamentosMensal,
    equipamentosAnual: equipamentosMensal * MESES_POR_ANO,
    recursosIncompletos: recursosConsolidados.filter((r) => custoRecurso(r).estado !== "completo"),
    totalMensal,
    totalAnual: totalMensal * MESES_POR_ANO,
    etapasSemCusto: etapas.filter(
      (e) => e.origemCustoHora === "sem-custo" && e.tempoMinutos > 0,
    ),
    etapasIncompletas: etapas.filter((e) => situacaoCusto(e).estado !== "completo"),
  };
}

/** Atividades incompletas do cenário e de todos os subprocessos abaixo dele. */
export function contarIncompletas(r: ResumoCenario): number {
  return r.etapasIncompletas.length + r.subprocessos.reduce((s, p) => s + p.incompletas, 0);
}

export type ItemRanking =
  | { tipo: "atividade"; id: string; nome: string; mensal: number; situacao: SituacaoCusto }
  | {
      tipo: "subprocesso";
      /** Nó do subprocesso no cenário (para selecionar no canvas). */
      id: string;
      fluxoId: string;
      nome: string;
      /** Total do fluxo apontado (rollup: pessoas + uso + mensalidades dele). */
      mensal: number;
      incompletas: number;
    };

/**
 * Ranking de custo/mês com atividades E rollups de subprocessos (cada fluxo apontado aparece
 * uma vez, com o total dele). Do mais caro para o mais barato; empate mantém a ordem do desenho.
 */
export function rankingCusto(r: ResumoCenario): ItemRanking[] {
  const itens: ItemRanking[] = [
    ...r.etapas.map((e) => ({ tipo: "atividade" as const, id: e.id, nome: e.nome, mensal: e.mensal, situacao: situacaoCusto(e) })),
    ...r.subprocessos
      .filter((p) => p.noIds.length > 0)
      .map((p) => ({
        tipo: "subprocesso" as const,
        id: p.noIds[0],
        fluxoId: p.id,
        nome: p.nome,
        mensal: p.totalMensal,
        incompletas: p.incompletas,
      })),
  ];
  return itens
    .map((x, i) => [x, i] as const)
    .sort((a, b) => b[0].mensal - a[0].mensal || a[1] - b[1])
    .map(([x]) => x);
}

export type PendenciaRelatorio = { cenario: "atual" | "proposto"; nome: string; texto: string };

/**
 * Atividades com custo incompleto para o relatório (Atual e Proposto), com o que falta.
 * Substitui a regra antiga "sem custo/hora (contadas como R$ 0)": nada aparece como R$ 0 silencioso.
 */
export function pendenciasRelatorio(atual: ResumoCenario, proposto: ResumoCenario | null): PendenciaRelatorio[] {
  const lista = (cenario: "atual" | "proposto", r: ResumoCenario) => [
    ...r.etapasIncompletas.map((e) => ({ cenario, nome: e.nome, texto: situacaoCusto(e).texto })),
    ...r.recursosIncompletos.map((x) => ({ cenario, nome: `Equipamento: ${x.nome}`, texto: custoRecurso(x).texto })),
  ];
  return [...lista("atual", atual), ...(proposto ? lista("proposto", proposto) : [])];
}
