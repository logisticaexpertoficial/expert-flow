// UX-29: busca de atividades e comandos da paleta (Ctrl/Cmd + K). Funções puras, sem tocar em dados.
import type { ContextoCusto } from "./custos.ts";
import { atividadesDoCenario, custoEtapa } from "./custos.ts";
import { t as tr } from "./i18n/index.ts";
import type { Cenario } from "./tipos.ts";

export type ItemAtividade = { id: string; nome: string; cargo: string | null; mensal: number };

export type IdComando = "tabela" | "desenho" | "comparativo" | "atual" | "proposto";
export type Comando = { id: IdComando; rotulo: string; palavras: string };

/** Minúsculas e sem acentos, para "analise" achar "Análise". */
export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function itensDeAtividade(cenario: Cenario, ctx: ContextoCusto): ItemAtividade[] {
  return atividadesDoCenario(cenario).map((n) => {
    const c = custoEtapa(n, ctx);
    return { id: n.id, nome: c.nome, cargo: c.cargoNome, mensal: c.mensal };
  });
}

/** 0 = nome começa com o termo; 1 = começa uma palavra do nome; 2 = está no nome; 3 = está no cargo; null = não casa. */
function pontos(item: ItemAtividade, q: string): number | null {
  const nome = normalizar(item.nome);
  if (nome.startsWith(q)) return 0;
  if (nome.split(/\s+/).some((p) => p.startsWith(q))) return 1;
  if (nome.includes(q)) return 2;
  if (item.cargo && normalizar(item.cargo).includes(q)) return 3;
  return null;
}

/** Sem termo, devolve as primeiras; com termo, ordena por relevância e mantém a ordem original nos empates. */
export function buscarAtividades(itens: ItemAtividade[], consulta: string, limite = 8): ItemAtividade[] {
  const q = normalizar(consulta);
  if (!q) return itens.slice(0, limite);
  return itens
    .map((item, i) => ({ item, i, p: pontos(item, q) }))
    .filter((x): x is { item: ItemAtividade; i: number; p: number } => x.p !== null)
    .sort((a, b) => a.p - b.p || a.i - b.i)
    .slice(0, limite)
    .map((x) => x.item);
}

/** Só navegação e abertura de telas. Nenhum comando grava, exclui, envia ou publica. */
export function comandosDisponiveis(visao: "desenho" | "comparativo" | "tabela", temProposto: boolean): Comando[] {
  const todos: Comando[] = [
    { id: "desenho", rotulo: tr("paleta.verDesenho"), palavras: "desenho canvas mapa fluxo drawing map flow" },
    { id: "tabela", rotulo: tr("paleta.abrirTabela"), palavras: "tabela lista atividades table list activities" },
    { id: "atual", rotulo: tr("paleta.abrirAtual"), palavras: "atual as-is cenario current scenario" },
  ];
  if (temProposto) {
    todos.push({ id: "proposto", rotulo: tr("paleta.abrirProposto"), palavras: "proposto to-be cenario proposed scenario" });
    todos.push({ id: "comparativo", rotulo: tr("paleta.verComparativo"), palavras: "comparativo comparar economia atual proposto compare savings current proposed" });
  }
  return todos.filter((c) => !(c.id === "desenho" && visao === "desenho") && !(c.id === "tabela" && visao === "tabela") && !(c.id === "comparativo" && visao === "comparativo"));
}

export function filtrarComandos(comandos: Comando[], consulta: string): Comando[] {
  const q = normalizar(consulta);
  if (!q) return comandos;
  return comandos.filter((c) => normalizar(`${c.rotulo} ${c.palavras}`).includes(q));
}
