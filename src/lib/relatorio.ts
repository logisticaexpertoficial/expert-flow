import { formatarBRL, plural } from "./formato.ts";
import { formatarMeses, retornoDoInvestimento } from "./retorno.ts";
import { compararCenarios, type Comparativo } from "./comparativo.ts";
import { custoEtapa, pendenciasRelatorio, resumoCenario, situacaoCusto, type PendenciaRelatorio, type ResumoCenario } from "./custos.ts";
import { oportunidades } from "./oportunidades.ts";
import { ehAtividade } from "./elementos.ts";
import { tipoAtividadeEfetivo } from "./tipoAtividade.ts";
import type { Cliente, Fluxo, ModoExecucao, Sistema, TipoAtividade } from "./tipos.ts";

// Conteúdo executivo do relatório de consultoria (F2): números da capa, quadro Atual × Proposto,
// oportunidades priorizadas e avisos. Puro (sem React), para testar o que vai para o PDF.

/** Horas produtivas de uma pessoa em tempo integral por mês (220 h CLT menos pausas/ausências). */
export const HORAS_FTE_MES = 176;

export type FormatoLinha = "brl" | "horas" | "numero";

export type LinhaExecutiva = {
  rotulo: string;
  formato: FormatoLinha;
  atual: number;
  proposto: number | null;
  /** Atual − Proposto: positivo = o Proposto reduz. */
  reducao: number | null;
  total?: boolean;
  informativa?: boolean;
};

export type OportunidadeRelatorio = {
  id: string;
  nome: string;
  tipo: TipoAtividade;
  mensal: number;
  completo: boolean;
  frequenciaMensal: number;
  pontuacao: number;
  /** O que o Proposto faz com a mesma atividade (mesmo id); null = sem Proposto. */
  noProposto: { situacao: "removida" } | { situacao: "mantida"; tipo: TipoAtividade; mensal: number; reducao: number } | null;
};

export type Manchete = { rotulo: string; valorAnual: number; valorMensal: number; positivo: boolean };

export type ResumoExecutivo = {
  atual: ResumoCenario;
  comp: Comparativo | null;
  manchete: Manchete;
  horasLiberadasMes: number | null;
  ftes: number | null;
  linhas: LinhaExecutiva[];
  oportunidades: OportunidadeRelatorio[];
  pendencias: (PendenciaRelatorio & { quantidade?: number })[];
  investimentoCapa: string | null;
  premissaInvestimento: string;
  /** Sistemas citados no relatório (Atual + Proposto, com subprocessos), sem repetição. */
  sistemas: Sistema[];
  sistemasNovos: Sistema[];
  sistemasRemovidos: Sistema[];
};

/** Linhas que só aparecem quando há valor (não poluem fluxos sem subprocesso/equipamento). */
const DETALHE_SUB = "Dos quais, em subprocessos (já incluídos, R$/mês)";
const OPCIONAIS = new Set(["Equipamentos (R$/mês)", DETALHE_SUB]);

function pendenciasSubprocessos(r: ResumoCenario, cenario: PendenciaRelatorio["cenario"]) {
  return r.subprocessos.filter((sub) => sub.incompletas > 0).map((sub) => ({
    cenario,
    nome: `Subprocesso: ${sub.nome}`,
    quantidade: sub.incompletas,
    texto: plural(sub.incompletas, "atividade com custo incompleto", "atividades com custo incompleto"),
  }));
}

function investimentoRelatorio(fluxo: Fluxo, comp: Comparativo | null) {
  const retorno = retornoDoInvestimento(fluxo.investimentoUnico, comp?.resultadoLiquidoMensal ?? 0);
  if (retorno.estado === "sem-investimento") {
    return { investimentoCapa: null, premissaInvestimento: "Sem investimento de implantação informado." };
  }
  const prazo = !comp
    ? "Crie um cenário Proposto para estimar o retorno."
    : retorno.estado === "ok"
      ? `Retorno estimado em ${formatarMeses(retorno.meses)}.`
      : "O Proposto não reduz o custo mensal, por isso não há retorno a calcular.";
  return {
    investimentoCapa: `Investimento de implantação: ${formatarBRL(retorno.investimento)}. ${prazo}`,
    premissaInvestimento: "O investimento único é apresentado à parte dos custos recorrentes.",
  };
}

const pessoas = (modo: ModoExecucao) => modo === "manual" || modo === "hibrida";

export function resumoExecutivo(fluxo: Fluxo, cliente: Cliente): ResumoExecutivo {
  const atual = resumoCenario(fluxo.atual, cliente, undefined, "atual");
  const comp = fluxo.proposto ? compararCenarios(fluxo.atual, fluxo.proposto, cliente) : null;
  const p = comp?.proposto ?? null;
  const linha = (rotulo: string, formato: FormatoLinha, f: (r: ResumoCenario) => number, total = false): LinhaExecutiva => {
    const a = f(atual);
    const v = p ? f(p) : null;
    return { rotulo, formato, atual: a, proposto: v, reducao: v === null ? null : a - v, total };
  };
  const linhas = [
    linha("Pessoas (R$/mês)", "brl", (r) => r.pessoasMensal),
    linha("Uso de sistemas (R$/mês)", "brl", (r) => r.usoMensal),
    linha("Mensalidades de sistemas (R$/mês)", "brl", (r) => r.sistemasMensal),
    linha("Equipamentos (R$/mês)", "brl", (r) => r.equipamentosMensal),
    linha("Total (R$/mês)", "brl", (r) => r.totalMensal, true),
    { ...linha(DETALHE_SUB, "brl", (r) => r.subprocessosMensal), informativa: true },
    linha("Total (R$/ano)", "brl", (r) => r.totalAnual, true),
    linha("Horas de trabalho / mês", "horas", (r) => r.horasMes),
    linha("Atividades com pessoa (manual ou híbrida)", "numero", (r) => r.etapas.filter((e) => pessoas(e.modo)).length),
  ].filter((l) => !OPCIONAIS.has(l.rotulo) || l.atual !== 0 || (l.proposto ?? 0) !== 0);

  const manchete: Manchete = comp
    ? {
        rotulo: comp.resultadoLiquidoMensal >= 0 ? "Economia líquida estimada" : "Custo adicional estimado",
        valorAnual: Math.abs(comp.resultadoLiquidoAnual),
        valorMensal: Math.abs(comp.resultadoLiquidoMensal),
        positivo: comp.resultadoLiquidoMensal >= 0,
      }
    : { rotulo: "Custo atual do processo", valorAnual: atual.totalAnual, valorMensal: atual.totalMensal, positivo: true };

  const porIdProposto = new Map((fluxo.proposto?.nodes ?? []).filter(ehAtividade).map((n) => [n.id, n]));
  const ops: OportunidadeRelatorio[] = oportunidades(fluxo.atual, cliente).map((o) => {
    let noProposto: OportunidadeRelatorio["noProposto"] = null;
    if (fluxo.proposto) {
      const n = porIdProposto.get(o.id);
      if (!n) noProposto = { situacao: "removida" };
      else {
        const c = custoEtapa(n, cliente);
        noProposto = { situacao: "mantida", tipo: tipoAtividadeEfetivo(n.data).tipo, mensal: c.mensal, reducao: o.mensal - c.mensal };
      }
    }
    return { id: o.id, nome: o.nome, tipo: o.tipo, mensal: o.mensal, completo: situacaoCusto(o).estado === "completo", frequenciaMensal: o.frequenciaMensal, pontuacao: o.pontuacao, noProposto };
  });

  const vistos = new Map<string, Sistema>();
  for (const s of [...atual.sistemasConsolidados, ...(p?.sistemasConsolidados ?? [])]) vistos.set(s.id, s);

  return {
    atual,
    comp,
    manchete,
    horasLiberadasMes: comp ? comp.horasLiberadasMes : null,
    ftes: comp ? comp.horasLiberadasMes / HORAS_FTE_MES : null,
    linhas,
    oportunidades: ops,
    ...investimentoRelatorio(fluxo, comp),
    pendencias: [
      ...pendenciasRelatorio(atual, p),
      ...pendenciasSubprocessos(atual, "atual"),
      ...(p ? pendenciasSubprocessos(p, "proposto") : []),
    ],
    sistemas: [...vistos.values()],
    sistemasNovos: comp?.sistemasNovos ?? [],
    sistemasRemovidos: comp?.sistemasRemovidos ?? [],
  };
}

export function variacaoHoras(horasLiberadas: number) {
  return {
    rotulo: horasLiberadas < 0 ? "Horas adicionais" : "Horas liberadas",
    horas: Math.abs(horasLiberadas),
  };
}
