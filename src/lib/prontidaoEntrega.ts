import { plural } from "./formato.ts";
import { novasSoNoAtual } from "./novasNoAtual.ts";
import { PREFIXO_RASCUNHO } from "./rascunhoLeitura.ts";
import { resumoExecutivo } from "./relatorio.ts";
import type { Cliente, Fluxo } from "./tipos.ts";

/** Um motivo para revisar antes de entregar ao cliente. */
export type PendenciaEntrega = { id: "rascunho" | "custos" | "novas" | "desenho"; texto: string };

const nomeComRascunho = (nome: string): boolean => nome.startsWith(PREFIXO_RASCUNHO);
export const nomeSemRascunho = (nome: string): string => nome.slice(nomeComRascunho(nome) ? PREFIXO_RASCUNHO.length : 0).trim() || nome;

/** O que falta para o relatório poder ir ao cliente sem constrangimento. Lista vazia = pronto. */
export function pendenciasDeEntrega(fluxo: Fluxo, cliente: Cliente): PendenciaEntrega[] {
  const pendencias: PendenciaEntrega[] = [];
  if (nomeComRascunho(fluxo.nome)) pendencias.push({ id: "rascunho", texto: `O nome do fluxo ainda tem ${PREFIXO_RASCUNHO} e aparece na capa.` });
  const resumo = resumoExecutivo(fluxo, cliente);
  const incompletos = resumo.pendencias.reduce((soma, p) => soma + (p.quantidade ?? 1), 0);
  // Reteste de 23/12: o relatório já listava os pontos abertos do desenho, mas o aviso antes de entregar não.
  // O mesmo ponto no Atual e no Proposto conta uma vez.
  const desenho = new Set(resumo.avisosAbertos.map((a) => a.texto)).size;
  if (desenho) pendencias.push({ id: "desenho", texto: `${plural(desenho, "ponto do desenho está aberto", "pontos do desenho estão abertos")} (ligação faltando ou elemento solto): veja "Pontos a revisar" no fluxo.` });
  if (incompletos) pendencias.push({ id: "custos", texto: `${plural(incompletos, "item está", "itens estão")} com custo incompleto: os totais estão subestimados.` });
  const novas = novasSoNoAtual(fluxo).length;
  if (novas) pendencias.push({ id: "novas", texto: `${plural(novas, "atividade criada", "atividades criadas")} depois do Proposto ${novas === 1 ? "conta" : "contam"} como economia: decida em Atual × Proposto.` });
  return pendencias;
}
