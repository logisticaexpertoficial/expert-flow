import { Cog, Hand, Inbox, Laptop, ListChecks, Send, type LucideIcon } from "lucide-react";
import { t } from "./i18n/index.ts";
import type { EtapaData, TipoAtividade } from "./tipos.ts";

export const INFO_TIPO_ATIVIDADE: Record<TipoAtividade, {
  rotulo: string;
  descricao: string;
  icone: LucideIcon;
  cor: string;
}> = {
  manual: { get rotulo() { return t("tipo.manual"); }, get descricao() { return t("tipo.manual.descricao"); }, icone: Hand, cor: "#475569" },
  // Teste de 23/12: "Sistema" aqui e "Sistema" no modo de execução significavam coisas diferentes (o card dizia Sistema
  // e o gráfico dizia Híbrida). O nome agora diz o que é: uma pessoa operando um sistema.
  sistema: { get rotulo() { return t("tipo.sistema"); }, get descricao() { return t("tipo.sistema.descricao"); }, icone: Laptop, cor: "#1e40af" },
  automatica: { get rotulo() { return t("tipo.automatica"); }, get descricao() { return t("tipo.automatica.descricao"); }, icone: Cog, cor: "#166534" },
  envio: { get rotulo() { return t("tipo.envio"); }, get descricao() { return t("tipo.envio.descricao"); }, icone: Send, cor: "#0f766e" },
  recebimento: { get rotulo() { return t("tipo.recebimento"); }, get descricao() { return t("tipo.recebimento.descricao"); }, icone: Inbox, cor: "#0e7490" },
  decisao: { get rotulo() { return t("tipo.decisao"); }, get descricao() { return t("tipo.decisao.descricao"); }, icone: ListChecks, cor: "#92400e" },
};

export const ORDEM_TIPOS_ATIVIDADE = Object.keys(INFO_TIPO_ATIVIDADE) as TipoAtividade[];

export function ehTipoAtividade(valor: unknown): valor is TipoAtividade {
  return typeof valor === "string" && Object.hasOwn(INFO_TIPO_ATIVIDADE, valor);
}

export function tipoAtividadeEfetivo(data: Pick<EtapaData, "tipoAtividade" | "modo" | "sistemaIds">): {
  tipo: TipoAtividade;
  sugerido: boolean;
} {
  if (data.tipoAtividade !== undefined) return { tipo: data.tipoAtividade, sugerido: false };
  if (data.modo === "automatica") return { tipo: "automatica", sugerido: true };
  if (data.sistemaIds.length > 0 || data.modo === "sistema" || data.modo === "hibrida") {
    return { tipo: "sistema", sugerido: true };
  }
  return { tipo: "manual", sugerido: true };
}
