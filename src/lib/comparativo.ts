import {
  atividadesDoCenario,
  custoEtapa,
  MESES_POR_ANO,
  resumoCenario,
  type ContextoCusto,
  type CustoEtapa,
  type ResumoCenario,
} from "./custos.ts";
import { t as tr } from "./i18n/index.ts";
import { rotuloModo } from "./modos.ts";
import type { Cargo, Cenario, EtapaNode, Recurso, Sistema } from "./tipos.ts";

// Etapas são comparadas pelo id: o Proposto nasce como cópia do Atual (mesmos ids).
// Etapa só no Atual = removida; só no Proposto = nova; nos dois com diferença = alterada.

export type StatusEtapa = "removida" | "nova" | "alterada" | "igual";

export type DiferencaEtapa = {
  id: string;
  nome: string;
  status: StatusEtapa;
  atual: CustoEtapa | null;
  proposto: CustoEtapa | null;
  /** O que mudou, em texto (ex.: "tempo 15 → 5 min"). */
  mudancas: string[];
  /** Positivo = economia (atual − proposto), em R$/mês de custo direto (pessoas + uso). */
  economiaMensal: number;
  horasLiberadasMes: number;
};

export type Comparativo = {
  atual: ResumoCenario;
  proposto: ResumoCenario;
  economiaPessoasMensal: number;
  economiaPessoasAnual: number;
  /** Positivo = economia no custo por uso dos sistemas. */
  economiaUsoMensal: number;
  horasLiberadasMes: number;
  sistemasRemovidos: Sistema[];
  sistemasNovos: Sistema[];
  /** Positivo = economia no custo mensal (fixo) dos sistemas (atual − proposto), R$/mês. */
  economiaSistemasMensal: number;
  /** v0.5.6: positivo = economia no custo estimado de equipamentos (atual − proposto), R$/mês. */
  economiaEquipamentosMensal: number;
  recursosRemovidos: Recurso[];
  recursosNovos: Recurso[];
  /** Total atual − total proposto, R$/mês. */
  resultadoLiquidoMensal: number;
  resultadoLiquidoAnual: number;
  etapas: DiferencaEtapa[];
};

const fmt = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

function mudancas(a: EtapaNode, ca: CustoEtapa, p: EtapaNode, cp: CustoEtapa, recursos: Recurso[], cargos: Cargo[] = []): string[] {
  const m: string[] = [];
  const nenhum = tr("comum.nenhum");
  if (a.data.label !== p.data.label) m.push(tr("mudanca.nome", { de: a.data.label, para: p.data.label }));
  if (a.data.modo !== p.data.modo) m.push(tr("mudanca.modo", { de: rotuloModo(a.data.modo), para: rotuloModo(p.data.modo) }));
  if (ca.tempoMinutos !== cp.tempoMinutos) m.push(tr("mudanca.tempo", { de: fmt(ca.tempoMinutos), para: fmt(cp.tempoMinutos) }));
  if (ca.frequenciaMensal !== cp.frequenciaMensal) m.push(tr("mudanca.vezes", { de: fmt(ca.frequenciaMensal), para: fmt(cp.frequenciaMensal) }));
  if (ca.cargoNome !== cp.cargoNome) m.push(tr("mudanca.cargo", { de: ca.cargoNome ?? nenhum, para: cp.cargoNome ?? nenhum }));
  if (ca.custoHora !== cp.custoHora) m.push(tr("mudanca.custoHora", { de: fmt(ca.custoHora), para: fmt(cp.custoHora) }));
  const sa = [...a.data.sistemaIds].sort().join();
  const sp = [...p.data.sistemaIds].sort().join();
  if (sa !== sp) m.push(tr("mudanca.sistemas", { de: ca.sistemas.map((f) => f.nome).join(", ") || nenhum, para: cp.sistemas.map((f) => f.nome).join(", ") || nenhum }));
  const ea = [...new Set(a.data.envolvidosIds ?? [])].sort();
  const ep = [...new Set(p.data.envolvidosIds ?? [])].sort();
  if (ea.join() !== ep.join()) {
    const nomes = (ids: string[]) => ids.map((id) => cargos.find((c) => c.id === id)?.nome).filter(Boolean).join(", ") || nenhum;
    m.push(tr("mudanca.envolvidos", { de: nomes(ea), para: nomes(ep) }));
  }
  const ra = [...new Set(a.data.recursoIds ?? [])].sort();
  const rp = [...new Set(p.data.recursoIds ?? [])].sort();
  if (ra.join() !== rp.join()) {
    const nomes = (ids: string[]) => ids.map((id) => recursos.find((r) => r.id === id)?.nome).filter(Boolean).join(", ") || nenhum;
    m.push(tr("mudanca.equipamentos", { de: nomes(ra), para: nomes(rp) }));
  }
  return m;
}

export function compararCenarios(atual: Cenario, proposto: Cenario, ctx: ContextoCusto): Comparativo {
  const ra = resumoCenario(atual, ctx);
  const rp = resumoCenario(proposto, ctx);
  // Só elementos com custo entram na diferença por etapa.
  const nosAtual = atividadesDoCenario(atual);
  const nosProposto = atividadesDoCenario(proposto);
  const porIdProposto = new Map(nosProposto.map((n) => [n.id, n]));
  const idsAtual = new Set(nosAtual.map((n) => n.id));

  const etapas: DiferencaEtapa[] = [];
  for (const a of nosAtual) {
    const ca = custoEtapa(a, ctx);
    const p = porIdProposto.get(a.id);
    if (!p) {
      etapas.push({ id: a.id, nome: ca.nome, status: "removida", atual: ca, proposto: null, mudancas: [], economiaMensal: ca.mensal, horasLiberadasMes: ca.horasMes });
      continue;
    }
    const cp = custoEtapa(p, ctx);
    const m = mudancas(a, ca, p, cp, ctx.recursos ?? [], ctx.cargos);
    etapas.push({
      id: a.id,
      nome: cp.nome,
      status: m.length ? "alterada" : "igual",
      atual: ca,
      proposto: cp,
      mudancas: m,
      economiaMensal: ca.mensal - cp.mensal,
      horasLiberadasMes: ca.horasMes - cp.horasMes,
    });
  }
  for (const p of nosProposto) {
    if (idsAtual.has(p.id)) continue;
    const cp = custoEtapa(p, ctx);
    etapas.push({ id: p.id, nome: cp.nome, status: "nova", atual: null, proposto: cp, mudancas: [], economiaMensal: -cp.mensal, horasLiberadasMes: -cp.horasMes });
  }

  const idsSa = new Set(ra.sistemasConsolidados.map((f) => f.id));
  const idsSp = new Set(rp.sistemasConsolidados.map((f) => f.id));
  const idsRa = new Set(ra.recursosConsolidados.map((r) => r.id));
  const idsRp = new Set(rp.recursosConsolidados.map((r) => r.id));
  const economiaPessoasMensal = ra.pessoasMensal - rp.pessoasMensal;
  const resultadoLiquidoMensal = ra.totalMensal - rp.totalMensal;

  return {
    atual: ra,
    proposto: rp,
    economiaPessoasMensal,
    economiaPessoasAnual: economiaPessoasMensal * MESES_POR_ANO,
    economiaUsoMensal: ra.usoMensal - rp.usoMensal,
    horasLiberadasMes: ra.horasMes - rp.horasMes,
    sistemasRemovidos: ra.sistemasConsolidados.filter((f) => !idsSp.has(f.id)),
    sistemasNovos: rp.sistemasConsolidados.filter((f) => !idsSa.has(f.id)),
    economiaSistemasMensal: ra.sistemasMensal - rp.sistemasMensal,
    economiaEquipamentosMensal: ra.equipamentosMensal - rp.equipamentosMensal,
    recursosRemovidos: ra.recursosConsolidados.filter((r) => !idsRp.has(r.id)),
    recursosNovos: rp.recursosConsolidados.filter((r) => !idsRa.has(r.id)),
    resultadoLiquidoMensal,
    resultadoLiquidoAnual: resultadoLiquidoMensal * MESES_POR_ANO,
    etapas,
  };
}
