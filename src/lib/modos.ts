import type { ModoExecucao } from "./tipos.ts";

// Modos de execução da atividade. A cor é usada no card, na legenda e no desenho do relatório.

export const ORDEM_MODOS: ModoExecucao[] = ["manual", "hibrida", "sistema", "automatica"];

export const INFO_MODO: Record<ModoExecucao, { rotulo: string; descricao: string; cor: string; fundo: string }> = {
  manual: {
    rotulo: "Manual",
    descricao: "Feita por uma pessoa, sem sistema (ou só com papel/e-mail).",
    cor: "#64748b",
    fundo: "#f8fafc",
  },
  hibrida: {
    rotulo: "Híbrida",
    descricao: "Pessoa e sistema juntos: alguém opera um sistema para concluir a atividade.",
    cor: "#0e7490",
    fundo: "#ecfeff",
  },
  sistema: {
    rotulo: "Assistida pelo sistema",
    descricao: "Executada principalmente no sistema; a pessoa só dispara ou confere.",
    cor: "#2563eb",
    fundo: "#eff6ff",
  },
  automatica: {
    rotulo: "Automática",
    descricao: "Roda sozinha (robô, integração). Pode ter tempo de pessoa zero: o custo vem só dos sistemas.",
    cor: "#059669",
    fundo: "#ecfdf5",
  },
};

export function rotuloModo(modo: string): string {
  return INFO_MODO[modo as ModoExecucao]?.rotulo ?? modo;
}
