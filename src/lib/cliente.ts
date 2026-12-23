import { resumoCenario, situacaoCusto } from "./custos.ts";
import type { Cliente, Fluxo, NomeCenario } from "./tipos.ts";
import { compararCenarios, type StatusEtapa } from "./comparativo.ts";

function agregadoCliente(cliente: Cliente, cenario: NomeCenario) {
  const locais = cliente.fluxos.map((f) => {
    const c = cenario === "proposto" ? f.proposto ?? f.atual : f.atual;
    return { ...c, nodes: c.nodes.filter((n) => n.type !== "subprocesso") };
  });
  // Um cenário agregado reúne atividades locais; o cálculo existente deduplica catálogos.
  return resumoCenario({ nodes: locais.flatMap((c) => c.nodes), edges: [] }, { ...cliente, fluxos: [] });
}

function totaisCliente(cliente: Cliente) {
  const atual = agregadoCliente(cliente, "atual");
  const proposto = cliente.fluxos.some((f) => f.proposto) ? agregadoCliente(cliente, "proposto") : atual;
  return { atual, proposto };
}

/** Só leitura: usa o cálculo canônico sem percorrer filhos novamente. */
export function resumoCliente(cliente: Cliente, cenario: NomeCenario = "atual") {
  const fluxos = cliente.fluxos.map((fluxo) => {
    const atual = resumoCenario(fluxo.atual, cliente);
    const proposto = fluxo.proposto ? resumoCenario(fluxo.proposto, cliente) : null;
    return { fluxo, atual, proposto, economia: proposto ? atual.totalMensal - proposto.totalMensal : null };
  });
  const { atual, proposto } = totaisCliente(cliente);
  const direto = cenario === "proposto" ? proposto : atual;
  const somaSemDeduplicar = fluxos.reduce((s, f) => s + (cenario === "proposto" ? f.proposto ?? f.atual : f.atual).totalMensal, 0);
  const sistemasCompartilhados = cliente.sistemas.flatMap((sistema) => {
    const usados = fluxos.filter((f) => (cenario === "proposto" ? f.proposto ?? f.atual : f.atual).sistemasConsolidados.some((s) => s.id === sistema.id));
    return usados.length > 1 ? [{ sistema, fluxos: usados.map((f) => f.fluxo.nome) }] : [];
  });
  return {
    ...direto, fluxos, somaSemDeduplicar,
    economiaDeduplicacao: somaSemDeduplicar - direto.totalMensal,
    economiaProposto: atual.totalMensal - proposto.totalMensal,
    sistemasCompartilhados,
    temDadosCusto: direto.totalMensal > 0 || direto.etapas.some((e) => situacaoCusto(e).estado !== "vazio"),
    completas: direto.etapas.length - direto.etapasIncompletas.length,
    atividades: direto.etapas.length,
  };
}

export function filtrarFluxos(fluxos: readonly Fluxo[], busca: string): Fluxo[] {
  const chave = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
  return fluxos.filter((f) => chave(f.nome).includes(chave(busca)));
}
export function ordenarFluxos(fluxos: readonly Fluxo[], ordem: "nome" | "custo", cliente: Cliente): Fluxo[] {
  return [...fluxos].sort((a, b) => (ordem === "custo" ? resumoCenario(b.atual, cliente).totalMensal - resumoCenario(a.atual, cliente).totalMensal : 0) || a.nome.localeCompare(b.nome, "pt-BR"));
}

/**
 * UX-14: as quatro respostas da Visão do cliente, mantendo o Atual dos fluxos sem Proposto.
 * Usa os totais já calculados (resumoCenario) e a diferença do comparativo; nenhuma fórmula nova.
 * As oportunidades incluem pessoas e uso por execução. Custos fixos entram no agregado.
 */
export type OportunidadeCliente = { fluxoId: string; fluxoNome: string; atividade: string; economiaMensal: number; status: StatusEtapa };

export function comparativoCliente(cliente: Cliente, limite = 5) {
  const com = cliente.fluxos.filter((f) => f.proposto);
  const totais = totaisCliente(cliente);
  const atual = totais.atual.totalMensal;
  const proposto = totais.proposto.totalMensal;
  const todas: OportunidadeCliente[] = [];
  for (const f of com) {
    const c = compararCenarios(f.atual, f.proposto!, cliente);
    for (const e of c.etapas) {
      if (e.status === "igual" || Math.abs(e.economiaMensal) < 0.005) continue;
      todas.push({ fluxoId: f.id, fluxoNome: f.nome, atividade: e.nome, economiaMensal: e.economiaMensal, status: e.status });
    }
  }
  const economia = atual - proposto;
  const oportunidades = todas.sort((a, b) => Math.abs(b.economiaMensal) - Math.abs(a.economiaMensal)).slice(0, limite);
  return { totais, fluxosComProposto: com.length, atual, proposto, economia, percentual: atual > 0 ? (economia / atual) * 100 : null, totalVariacoes: todas.length, oportunidades };
}
