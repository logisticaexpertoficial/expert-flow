import { compararCenarios, type StatusEtapa } from "./comparativo.ts";
import { resumoCenario } from "./custos.ts";
import { HORAS_FTE_MES } from "./relatorio.ts";
import type { Cliente, Fluxo, ModoExecucao } from "./tipos.ts";

// Visão em HORAS do compartilhamento "sem custos" (P2). Nenhum valor monetário é lido nem exibido:
// usa os mesmos tempos e frequências do motor, só que olha horas/mês.

export type AtividadeHoras = {
  id: string;
  nome: string;
  modo: ModoExecucao;
  status: StatusEtapa | null;
  tempoMinutos: number;
  frequenciaMensal: number;
  horasMes: number;
  /** Horas/mês no Proposto (null sem Proposto ou se a atividade foi removida). */
  horasMesProposto: number | null;
  mudancas: string[];
};

export type ResumoHoras = {
  horasAtual: number;
  horasProposto: number | null;
  horasLiberadasMes: number | null;
  ftes: number | null;
  atividades: AtividadeHoras[];
};

export function resumoHoras(fluxo: Fluxo, cliente: Cliente): ResumoHoras {
  const atual = resumoCenario(fluxo.atual, cliente, undefined, "atual");
  if (!fluxo.proposto) {
    return {
      horasAtual: atual.horasMes,
      horasProposto: null,
      horasLiberadasMes: null,
      ftes: null,
      atividades: atual.etapas.map((e) => ({
        id: e.id, nome: e.nome, modo: e.modo, status: null, tempoMinutos: e.tempoMinutos,
        frequenciaMensal: e.frequenciaMensal, horasMes: e.horasMes, horasMesProposto: null, mudancas: [],
      })),
    };
  }
  const comp = compararCenarios(fluxo.atual, fluxo.proposto, cliente);
  const atividades: AtividadeHoras[] = comp.etapas.map((d) => {
    const base = d.atual ?? d.proposto!;
    return {
      id: d.id, nome: d.nome, modo: base.modo, status: d.status, tempoMinutos: base.tempoMinutos,
      frequenciaMensal: base.frequenciaMensal, horasMes: d.atual?.horasMes ?? 0,
      horasMesProposto: d.proposto ? d.proposto.horasMes : null, mudancas: d.mudancas,
    };
  });
  return {
    horasAtual: atual.horasMes,
    horasProposto: comp.proposto.horasMes,
    horasLiberadasMes: comp.horasLiberadasMes,
    ftes: comp.horasLiberadasMes / HORAS_FTE_MES,
    atividades,
  };
}
