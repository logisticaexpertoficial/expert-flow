import { Cog, Hand, Inbox, Laptop, ListChecks, Send, type LucideIcon } from "lucide-react";
import type { EtapaData, TipoAtividade } from "./tipos.ts";

export const INFO_TIPO_ATIVIDADE: Record<TipoAtividade, {
  rotulo: string;
  descricao: string;
  icone: LucideIcon;
  cor: string;
}> = {
  manual: { rotulo: "Manual", descricao: "A pessoa executa a tarefa manualmente.", icone: Hand, cor: "#475569" },
  // Teste de 23/12: "Sistema" aqui e "Sistema" no modo de execução significavam coisas diferentes (o card dizia Sistema
  // e o gráfico dizia Híbrida). O nome agora diz o que é: uma pessoa operando um sistema.
  sistema: { rotulo: "Pessoa no sistema", descricao: "A pessoa opera um sistema.", icone: Laptop, cor: "#1e40af" },
  automatica: { rotulo: "Automática", descricao: "O sistema faz sozinho.", icone: Cog, cor: "#166534" },
  envio: { rotulo: "Envio / passagem", descricao: "A tarefa envia uma mensagem, item ou responsabilidade.", icone: Send, cor: "#0f766e" },
  recebimento: { rotulo: "Recebimento", descricao: "A tarefa recebe uma mensagem, item ou responsabilidade.", icone: Inbox, cor: "#0e7490" },
  decisao: { rotulo: "Regra / verificação", descricao: "A atividade confere critérios ou aplica uma regra dentro do mesmo caminho do fluxo.", icone: ListChecks, cor: "#92400e" },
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
