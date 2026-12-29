import { t } from "./i18n/index.ts";
import type { ModoExecucao } from "./tipos.ts";

// Modos de execução da atividade. A cor é usada no card, na legenda e no desenho do relatório.

export const ORDEM_MODOS: ModoExecucao[] = ["manual", "hibrida", "sistema", "automatica"];

export const INFO_MODO: Record<ModoExecucao, { rotulo: string; descricao: string; cor: string; fundo: string }> = {
  manual: {
    get rotulo() { return t("modo.manual"); },
    get descricao() { return t("modo.manual.descricao"); },
    cor: "#64748b",
    fundo: "#f8fafc",
  },
  hibrida: {
    get rotulo() { return t("modo.hibrida"); },
    get descricao() { return t("modo.hibrida.descricao"); },
    cor: "#0e7490",
    fundo: "#ecfeff",
  },
  sistema: {
    get rotulo() { return t("modo.sistema"); },
    get descricao() { return t("modo.sistema.descricao"); },
    cor: "#2563eb",
    fundo: "#eff6ff",
  },
  automatica: {
    get rotulo() { return t("modo.automatica"); },
    get descricao() { return t("modo.automatica.descricao"); },
    cor: "#059669",
    fundo: "#ecfdf5",
  },
};

export function rotuloModo(modo: string): string {
  return INFO_MODO[modo as ModoExecucao]?.rotulo ?? modo;
}
