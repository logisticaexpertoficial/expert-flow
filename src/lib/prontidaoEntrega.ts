import { plural } from "./formato.ts";
import { novasSoNoAtual } from "./novasNoAtual.ts";
import { PREFIXO_RASCUNHO } from "./rascunhoLeitura.ts";
import { resumoExecutivo } from "./relatorio.ts";
import type { Cliente, Fluxo } from "./tipos.ts";

/** Um motivo para revisar antes de entregar ao cliente. */
export type PendenciaEntrega = { id: "rascunho" | "custos" | "novas"; texto: string };

const nomeComRascunho = (nome: string): boolean => nome.startsWith(PREFIXO_RASCUNHO);
export const nomeSemRascunho = (nome: string): string => nome.slice(nomeComRascunho(nome) ? PREFIXO_RASCUNHO.length : 0).trim() || nome;

/** O que falta para o relatório poder ir ao cliente sem constrangimento. Lista vazia = pronto. */
export function pendenciasDeEntrega(fluxo: Fluxo, cliente: Cliente): PendenciaEntrega[] {
  const pendencias: PendenciaEntrega[] = [];
  if (nomeComRascunho(fluxo.nome)) pendencias.push({ id: "rascunho", texto: `O nome do fluxo ainda tem ${PREFIXO_RASCUNHO} e aparece na capa.` });
  const incompletos = resumoExecutivo(fluxo, cliente).pendencias.reduce((soma, p) => soma + (p.quantidade ?? 1), 0);
  if (incompletos) pendencias.push({ id: "custos", texto: `${plural(incompletos, "item está", "itens estão")} com custo incompleto: os totais estão subestimados.` });
  const novas = novasSoNoAtual(fluxo).length;
  if (novas) pendencias.push({ id: "novas", texto: `${plural(novas, "atividade criada", "atividades criadas")} depois do Proposto ${novas === 1 ? "conta" : "contam"} como economia: decida em Atual × Proposto.` });
  return pendencias;
}
