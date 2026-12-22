// v0.6.0 — Card consolidado do processo aberto (canto direito do desenho).
// Minimalista: tempo total (ciclo de uma execução e horas/mês) e custo mensal em 3 parcelas.
// Usa o mesmo resumoCenario do painel (mesmas regras: sistemas e equipamentos 1× por fluxo;
// pessoas pelo R$/h do responsável — envolvidos não entram no custo).
import { contarIncompletas, naoNegativo, resumoCenario, type ContextoCusto } from "./custos.ts";
import { compararCenarios, type StatusEtapa } from "./comparativo.ts";
import { ehAtividade, tipoDoNo } from "./elementos.ts";
import { rollupFases } from "./fases.ts";
import { passagensEntreCargos } from "./handoffs.ts";
import { usoDosCargos } from "./gente.ts";
import { INFO_TIPO_ATIVIDADE, ORDEM_TIPOS_ATIVIDADE, tipoAtividadeEfetivo } from "./tipoAtividade.ts";
import type { Cargo, Cenario, Cliente, TipoAtividade } from "./tipos.ts";

export function contarTiposAtividade(cenario: Cenario) {
  const porTipo: Record<TipoAtividade, number> = {
    manual: 0, sistema: 0, automatica: 0, envio: 0, recebimento: 0, decisao: 0,
  };
  let sugeridos = 0;
  let total = 0;
  for (const no of cenario.nodes) {
    if (!ehAtividade(no)) continue;
    const efetivo = tipoAtividadeEfetivo(no.data);
    porTipo[efetivo.tipo] += 1;
    total += 1;
    if (efetivo.sugerido) sugeridos += 1;
  }
  return {
    manual: porTipo.manual,
    sistemaOuAutomatica: porTipo.sistema + porTipo.automatica,
    outros: porTipo.envio + porTipo.recebimento + porTipo.decisao,
    total,
    porTipo,
    sugeridos,
  };
}

export function compararTiposAtividade(atual: Cenario, proposto?: Cenario | null) {
  const a = contarTiposAtividade(atual);
  const p = proposto ? contarTiposAtividade(proposto) : null;
  return {
    atual: a,
    proposto: p,
    delta: p && {
      manual: p.manual - a.manual,
      sistemaOuAutomatica: p.sistemaOuAutomatica - a.sistemaOuAutomatica,
      outros: p.outros - a.outros,
    },
  };
}

export function formatarContagemTipos(porTipo: Record<TipoAtividade, number>, variacao = false): string {
  return ORDEM_TIPOS_ATIVIDADE
    .filter((tipo) => porTipo[tipo] !== 0)
    .map((tipo) => {
      const n = porTipo[tipo];
      return `${variacao && n > 0 ? "+" : ""}${n} ${INFO_TIPO_ATIVIDADE[tipo].rotulo}`;
    })
    .join(" · ");
}

export type Consolidado = {
  atividades: number;
  /** Soma do tempo (min) de cada atividade numa execução do processo (ciclo, sem paralelismo). */
  cicloMinutos: number;
  horasMes: number;
  totalMensal: number;
  parcelas: { gente: number; recursos: number; sistemas: number };
  /** Atividades (inclui subprocessos) com custo incompleto: o total está subestimado. */
  incompletas: number;
  /** Pacote (a) — atividades com custo completo (de `atividades`). Só contagem; nenhuma fórmula nova. */
  preenchidas: number;
  /**
   * Pacote (a) — estado dos dados de custo, para nunca exibir "R$ 0" como resultado:
   * "sem-dados" (nenhuma atividade preenchida e total 0), "parcial" (há pendências) ou "completo".
   */
  estadoDados: EstadoDadosCusto;
  /** Pacote (a) — nº de decisões (losangos) no cenário: a estimativa soma todos os ramos. */
  decisoes: number;
  /** Comparação com o outro cenário do fluxo, se existir. */
  comparacao: null | {
    /** Cenário que está aberto. */
    aberto: "atual" | "proposto";
    /** Atual − Proposto (positivo = o proposto economiza). */
    economiaMensal: number;
    percentual: number | null;
    economiaPessoasMensal: number;
  };
};

export type EstadoDadosCusto = "sem-dados" | "parcial" | "completo";

/** Pacote (a) — classifica a completude a partir das contagens já calculadas (sem mexer no cálculo). */
export function estadoDadosCusto(preenchidas: number, incompletas: number, totalMensal: number): EstadoDadosCusto {
  if (incompletas === 0) return "completo";
  if (preenchidas === 0 && totalMensal <= 0) return "sem-dados";
  return "parcial";
}

/** O card começa aberto só com espaço de sobra: em janelas menores ele cobriria os cards do desenho. */
export function consolidadoComecaAberto(larguraJanela: number, celular: boolean): boolean {
  return !celular && larguraJanela >= 1280;
}

export function consolidarCenario(
  cenario: Cenario,
  ctx: ContextoCusto,
  outro?: { cenario: Cenario; nome: "atual" | "proposto" } | null,
): Consolidado {
  const aberto = outro ? (outro.nome === "atual" ? "proposto" : "atual") : undefined;
  const r = resumoCenario(cenario, ctx, undefined, aberto);
  const cicloMinutos = r.cicloMinutos;
  let comparacao: Consolidado["comparacao"] = null;
  if (outro && aberto) {
    const o = resumoCenario(outro.cenario, ctx, undefined, outro.nome);
    const atual = aberto === "atual" ? r.totalMensal : o.totalMensal;
    const proposto = aberto === "proposto" ? r.totalMensal : o.totalMensal;
    const economiaMensal = atual - proposto;
    const pessoasAtual = aberto === "atual" ? r.pessoasMensal : o.pessoasMensal;
    const pessoasProposto = aberto === "proposto" ? r.pessoasMensal : o.pessoasMensal;
    comparacao = { aberto, economiaMensal, economiaPessoasMensal: pessoasAtual - pessoasProposto, percentual: atual > 0 ? (economiaMensal / atual) * 100 : null };
  }
  const incompletas = contarIncompletas(r);
  const preenchidas = r.etapas.length - r.etapasIncompletas.length;
  return {
    atividades: r.etapas.length,
    cicloMinutos,
    horasMes: r.horasMes,
    totalMensal: r.totalMensal,
    parcelas: {
      gente: r.pessoasMensal,
      recursos: r.equipamentosMensal,
      sistemas: r.sistemasMensal + r.usoMensal,
    },
    incompletas,
    preenchidas,
    estadoDados: estadoDadosCusto(preenchidas, incompletas, r.totalMensal),
    decisoes: cenario.nodes.filter((n) => tipoDoNo(n) === "decisao").length,
    comparacao,
  };
}

// A2 — Diagnóstico curto do cenário (sem Proposto) e diferença por atividade (com Proposto aberto).
// Só derivação: tudo sai de resumoCenario/custoEtapa e de compararCenarios; nenhuma fórmula nova de custo.

export type FatiaDiagnostico = { nome: string; mensal: number; percentual: number };

export type FaseDiagnostico = { faseId: string; nome: string; cicloMinutos: number; atividades: number; semTempo: number };

export type Diagnostico = {
  atividades: number;
  leadTimeMinutos: number | null;
  porFase: FaseDiagnostico[];
  faseMaisDemorada: FaseDiagnostico | null;
  handoffs: number;
  ligacoesSemCargo: number;
  decisoes: number;
  pendencias: string[];
  /** Atividade com maior custo direto/mês (ranking do resumo). */
  maisCara: { id: string; nome: string; mensal: number } | null;
  /** Atividade com maior tempo por execução. */
  maisDemorada: { id: string; nome: string; tempoMinutos: number } | null;
  /** Custo de gente por cargo (responsável), em % do custo total do processo. Maior primeiro. */
  porCargo: FatiaDiagnostico[];
  /** Mensalidade (1×) + uso (R$/execução × vezes/mês) de cada sistema, em % do custo total. Maior primeiro. */
  porSistema: FatiaDiagnostico[];
};

function fatias(mapa: Map<string, number>, total: number): FatiaDiagnostico[] {
  return [...mapa.entries()]
    .filter(([, v]) => v > 0)
    .map(([nome, mensal]) => ({ nome, mensal, percentual: total > 0 ? (mensal / total) * 100 : 0 }))
    .sort((a, b) => b.mensal - a.mensal || a.nome.localeCompare(b.nome, "pt-BR"));
}

export function diagnosticoCenario(cenario: Cenario, ctx: ContextoCusto, nome?: "atual" | "proposto",
  fases = rollupFases(cenario, ctx), passagens = passagensEntreCargos(cenario, ctx.cargos)): Diagnostico {
  const r = resumoCenario(cenario, ctx, undefined, nome);
  const maisCara = r.ranking[0] && r.ranking[0].mensal > 0 ? { id: r.ranking[0].id, nome: r.ranking[0].nome, mensal: r.ranking[0].mensal } : null;
  let maisDemorada: Diagnostico["maisDemorada"] = null;
  for (const e of r.etapas)
    if (e.tempoMinutos > 0 && (!maisDemorada || e.tempoMinutos > maisDemorada.tempoMinutos))
      maisDemorada = { id: e.id, nome: e.nome, tempoMinutos: e.tempoMinutos };
  const cargos = new Map<string, number>();
  for (const e of r.etapas) {
    if (e.pessoasMensal <= 0) continue;
    const chave = e.cargoNome ?? "Sem cargo";
    cargos.set(chave, (cargos.get(chave) ?? 0) + e.pessoasMensal);
  }
  // Sistemas: mensalidade 1× (como no total) + o uso que cada atividade deste desenho faz dele.
  const sistemas = new Map<string, number>();
  for (const s of r.sistemasConsolidados) {
    sistemas.set(s.nome, (sistemas.get(s.nome) ?? 0) + naoNegativo(s.custoMensal));
  }
  for (const e of r.etapas)
    for (const s of e.sistemas) {
      sistemas.set(s.nome, (sistemas.get(s.nome) ?? 0) + naoNegativo(s.custoPorUso) * e.frequenciaMensal);
    }
  const atividades = cenario.nodes.filter(ehAtividade);
  const semTempo = atividades.filter((n) => !(Number.isFinite(n.data.tempoMinutos) && n.data.tempoMinutos > 0)).length;
  const semCargo = atividades.filter((n) => !ctx.cargos.some((c) => c.id === n.data.cargoId)).length;
  const porFase = cenario.nodes.filter((n) => tipoDoNo(n) === "raia").map((n) => ({
    faseId: n.id, nome: n.data.label || "Fase", cicloMinutos: fases.get(n.id)?.cicloMinutos ?? 0,
    atividades: fases.get(n.id)?.atividades ?? 0,
    semTempo: atividades.filter((a) => a.raiaId === n.id && !(Number.isFinite(a.data.tempoMinutos) && a.data.tempoMinutos > 0)).length,
  }));
  const faseMaisDemorada = porFase.filter((f) => f.cicloMinutos > 0).sort((a, b) => b.cicloMinutos - a.cicloMinutos)[0] ?? null;
  const pendencias: string[] = [];
  if (semTempo) pendencias.push(`Tempo em ${semTempo} de ${atividades.length} atividades`);
  if (semCargo) pendencias.push(`Cargo em ${semCargo} atividades`);
  if (r.totalMensal <= 0) pendencias.push("Custo: preencha para ver % por cargo/sistema");
  return { atividades: atividades.length, leadTimeMinutos: atividades.length > semTempo ? r.cicloMinutos : null,
    porFase, faseMaisDemorada, handoffs: passagens.filter((p) => p.handoff).length,
    ligacoesSemCargo: passagens.filter((p) => p.semCargo).length,
    decisoes: cenario.nodes.filter((n) => tipoDoNo(n) === "decisao").length, pendencias,
    maisCara, maisDemorada, porCargo: fatias(cargos, r.totalMensal), porSistema: fatias(sistemas, r.totalMensal) };
}

export type DeltaAtividade = { status: StatusEtapa; /** Proposto − Atual, R$/mês (negativo = economia). */ delta: number };

/** Diferença de custo direto por atividade do Proposto (id → delta), a partir de compararCenarios. "igual" fica de fora. */
export function deltasAtividades(atual: Cenario, proposto: Cenario, ctx: ContextoCusto): Map<string, DeltaAtividade> {
  const m = new Map<string, DeltaAtividade>();
  for (const e of compararCenarios(atual, proposto, ctx).etapas) {
    if (e.status === "removida" || e.status === "igual") continue;
    m.set(e.id, { status: e.status, delta: -e.economiaMensal });
  }
  return m;
}

// A3 — Premissas do cálculo (bloco recolhível do card). Só leitura do modelo existente:
// cargos cujo custo/hora entra nas atividades deste desenho e resumo das frequências.

export type PremissaCargo = {
  cargo: Cargo;
  /** Atividades destes cenários cujo custo usa o R$/h do cargo (sem custo/hora próprio). */
  atividades: number;
  /** Em quantos fluxos do cliente o cargo aparece (o R$/h vale para todos). */
  fluxos: number;
};

export type Premissas = {
  cargos: PremissaCargo[];
  /** Atividades com custo/hora próprio (não seguem o cadastro Gente). */
  comCustoProprio: number;
  frequencia: { atividades: number; min: number | null; max: number | null; semFrequencia: number };
};

const temCustoProprio = (v: number | null | undefined) => v !== null && v !== undefined && Number.isFinite(v);

/**
 * `cenarios[0]` é o cenário aberto (base do resumo de frequência); os demais (ex.: o outro cenário
 * do fluxo) só somam cargos usados. Subprocessos não entram: têm o próprio fluxo.
 */
export function premissasCenario(cenarios: Cenario[], cliente: Pick<Cliente, "cargos" | "fluxos">): Premissas {
  const uso = usoDosCargos(cliente);
  const porCargo = new Map<string, number>();
  let comCustoProprio = 0;
  cenarios.forEach((c, i) => {
    for (const n of c.nodes) {
      if (!ehAtividade(n)) continue;
      if (temCustoProprio(n.data.custoHoraManual)) {
        if (i === 0) comCustoProprio += 1;
        continue;
      }
      if (n.data.cargoId && cliente.cargos.some((k) => k.id === n.data.cargoId))
        porCargo.set(n.data.cargoId, (porCargo.get(n.data.cargoId) ?? 0) + 1);
    }
  });
  const cargos = cliente.cargos
    .filter((k) => porCargo.has(k.id))
    .map((cargo) => ({ cargo, atividades: porCargo.get(cargo.id)!, fluxos: uso.get(cargo.id)?.fluxos ?? 0 }));
  const freqs = (cenarios[0]?.nodes ?? []).filter(ehAtividade).map((n) => naoNegativo(n.data.frequenciaMensal));
  const positivas = freqs.filter((f) => f > 0);
  return {
    cargos,
    comCustoProprio,
    frequencia: {
      atividades: freqs.length,
      min: positivas.length ? Math.min(...positivas) : null,
      max: positivas.length ? Math.max(...positivas) : null,
      semFrequencia: freqs.length - positivas.length,
    },
  };
}

/** Frequências só das atividades deste cenário, na ordem dos nós (sem subprocessos). */
export function frequenciasAtividades(cenario: Cenario): { id: string; nome: string; frequenciaMensal: number }[] {
  return cenario.nodes.filter(ehAtividade).map((n) => ({
    id: n.id,
    nome: n.data.label,
    frequenciaMensal: naoNegativo(n.data.frequenciaMensal),
  }));
}

export function idsSemFrequencia(cenario: Cenario): string[] {
  return frequenciasAtividades(cenario).filter((a) => a.frequenciaMensal <= 0).map((a) => a.id);
}

/** Apenas para cálculos. A geometria e a seleção continuam vindo do cenário vivo. */
function mesmosDados(a: Cenario | null, b: Cenario | null) {
  if (a === b) return true;
  if (!a || !b || a.nodes.length !== b.nodes.length || a.edges.length !== b.edges.length) return false;
  return a.nodes.every((n, i) => {
    const m = b.nodes[i];
    return n === m || (n.id === m.id && n.type === m.type && n.data === m.data && (n.raiaId ?? null) === (m.raiaId ?? null));
  }) && a.edges.every((e, i) => {
    const f = b.edges[i];
    return e === f || (e.id === f.id && e.source === f.source && e.target === f.target &&
      e.sourceHandle === f.sourceHandle && e.targetHandle === f.targetHandle && e.data === f.data);
  });
}

/** O store troca cliente e fluxo também ao medir ou selecionar. Preserva a
 * referência enquanto os cadastros e os dados dos fluxos forem os mesmos. */
export function criarSeletorCalculos() {
  let anterior: Cliente | null = null;
  return (cliente: Cliente | null) => {
    const base = anterior;
    if (base === cliente) return base;
    if (base && cliente && base.id === cliente.id && base.cargos === cliente.cargos &&
        base.recursos === cliente.recursos && base.tiposRecurso === cliente.tiposRecurso && base.sistemas === cliente.sistemas &&
        base.fluxos.length === cliente.fluxos.length && base.fluxos.every((f, i) => {
          const g = cliente.fluxos[i];
          return f === g || (f.id === g.id && f.nome === g.nome &&
            mesmosDados(f.atual, g.atual) && mesmosDados(f.proposto, g.proposto));
        })) return base;
    anterior = cliente;
    return cliente;
  };
}

export function dadosConsolidado(cenario: Cenario, cliente: Cliente, outro: { cenario: Cenario; nome: "atual" | "proposto" } | null,
  fases: ReturnType<typeof rollupFases>, passagens: ReturnType<typeof passagensEntreCargos>) {
  const frequencias = frequenciasAtividades(cenario);
  return {
    frequencias,
    semFrequencia: frequencias.filter((a) => a.frequenciaMensal <= 0).map((a) => a.id),
    c: consolidarCenario(cenario, cliente, outro),
    diag: outro?.nome === "atual" ? null : diagnosticoCenario(cenario, cliente, "atual", fases, passagens),
    prem: premissasCenario(outro ? [cenario, outro.cenario] : [cenario], cliente),
  };
}
