import { Bot, Hand, Monitor, UserCog, type LucideIcon } from "lucide-react";
import { INFO_MODO } from "@/lib/modos";
import type { ModoExecucao } from "@/lib/tipos";

export const ICONE_MODO: Record<ModoExecucao, LucideIcon> = {
  manual: Hand,
  hibrida: UserCog,
  sistema: Monitor,
  automatica: Bot,
};

export default function IconeModo({ modo, tamanho = 14 }: { modo: ModoExecucao; tamanho?: number }) {
  const Icone = ICONE_MODO[modo] ?? Hand;
  return <Icone size={tamanho} color={INFO_MODO[modo]?.cor} aria-label={INFO_MODO[modo]?.rotulo} />;
}
