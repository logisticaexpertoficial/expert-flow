import { alternarVinculo } from "./composicao.ts";
import { novoId } from "./id.ts";
import { semAcento } from "./rascunhoLeitura.ts";
import { novoRecurso } from "./recursos.ts";
import type { Cliente, EtapaData } from "./tipos.ts";

// Regras da caixa da atividade: quem faz, quem participa, com quais equipamentos e em quais sistemas.
// O mesmo conjunto vale para o painel lateral e para a edição no card.

export type LinhaVinculo = "responsavel" | "participam" | "recursos" | "sistemas";
export type OpcaoVinculo = { id: string; nome: string; detalhe: string; ligado: boolean };

const chave = (s: string) => semAcento(s).trim().replace(/\s+/g, " ");

/** Troca (ou tira, com `null`) o responsável. A taxa passa a vir do cargo, e ele deixa de constar em "Participam". */
export function definirResponsavel(d: Pick<EtapaData, "envolvidosIds">, cargoId: string | null): Partial<EtapaData> {
  if (!cargoId) return { cargoId: null };
  return {
    cargoId,
    custoHoraManual: null,
    ...(d.envolvidosIds?.includes(cargoId) ? { envolvidosIds: alternarVinculo(d.envolvidosIds, cargoId, false) } : {}),
  };
}

/** O que gravar ao clicar numa opção da lista: liga se estava solta, desliga se já estava. */
export function alternarOpcao(d: EtapaData, linha: LinhaVinculo, id: string): Partial<EtapaData> {
  if (linha === "responsavel") return definirResponsavel(d, d.cargoId === id ? null : id);
  const campo = linha === "participam" ? "envolvidosIds" : linha === "recursos" ? "recursoIds" : "sistemaIds";
  const atuais = d[campo] ?? [];
  return { [campo]: alternarVinculo(atuais, id, !atuais.includes(id)) };
}

/** Mesmo nome, sem diferenciar acento, maiúscula ou espaço repetido. */
export const mesmoNome = (a: string, b: string) => chave(a) === chave(b);

/** Busca sem diferenciar acento nem maiúscula. */
export function filtrarOpcoes(opcoes: OpcaoVinculo[], busca: string): OpcaoVinculo[] {
  const b = chave(busca);
  return b ? opcoes.filter((o) => chave(o.nome).includes(b)) : opcoes;
}

/** Item novo já no cadastro do cliente. Se o nome já existe, devolve o existente (nunca duplica). */
export function cadastrarPeloNome(cliente: Cliente, linha: LinhaVinculo, nome: string): { cliente: Cliente; id: string } {
  const limpo = nome.trim().replace(/\s+/g, " ");
  const igual = (l: { id: string; nome: string }[]) => l.find((x) => mesmoNome(x.nome, limpo))?.id;
  if (linha === "recursos") {
    const id = igual(cliente.recursos);
    if (id) return { cliente, id };
    const novo = { ...novoRecurso(novoId("rec-"), cliente.recursos.length + 1), nome: limpo, modoCusto: "hora" as const };
    return { cliente: { ...cliente, recursos: [...cliente.recursos, novo] }, id: novo.id };
  }
  if (linha === "sistemas") {
    const id = igual(cliente.sistemas);
    if (id) return { cliente, id };
    const novo = { id: novoId("sis-"), nome: limpo, logo: null, custoMensal: 0, custoPorUso: null };
    return { cliente: { ...cliente, sistemas: [...cliente.sistemas, novo] }, id: novo.id };
  }
  const id = igual(cliente.cargos);
  if (id) return { cliente, id };
  const novo = { id: novoId("cargo-"), nome: limpo, custoHora: 0, pendente: true };
  return { cliente: { ...cliente, cargos: [...cliente.cargos, novo] }, id: novo.id };
}
