// v0.13.0 — Atalhos de entrada do editor (/app?modelo=<id> e /app?novo=1). Funções puras:
// nunca removem nem alteram clientes existentes; no máximo acrescentam um no fim da lista.
import { criarClienteDeModelo, criarCopiaModelo, MODELOS, type IdModelo } from "./modelos.ts";
import { criarCliente } from "./operacoes.ts";
import type { Cliente } from "./tipos.ts";

export type Entrada = { tipo: "modelo"; id: IdModelo } | { tipo: "novo" };

export const NOME_CLIENTE_NOVO = "Novo cliente";
const PARAMETROS = ["modelo", "novo"];

/** `null` = comportamento padrão (inclusive para id de modelo desconhecido). */
export function lerEntrada(busca: string): Entrada | null {
  const p = new URLSearchParams(busca);
  const modelo = MODELOS.find((m) => m.id === p.get("modelo"));
  if (modelo) return { tipo: "modelo", id: modelo.id };
  return p.get("novo") === "1" ? { tipo: "novo" } : null;
}

/** Endereço sem os atalhos; os demais parâmetros (ex.: retorno do login da IA) e o hash ficam. */
export function semEntrada(endereco: string): string {
  const url = new URL(endereco);
  for (const p of PARAMETROS) url.searchParams.delete(p);
  return `${url.pathname}${url.search}${url.hash}`;
}

function nomeLivre(clientes: readonly Cliente[], base: string): string {
  const nomes = new Set(clientes.map((c) => c.nome));
  let nome = base;
  for (let numero = 2; nomes.has(nome); numero++) nome = `${base} (${numero})`;
  return nome;
}

const emBranco = (c: Cliente) =>
  /^Novo cliente( \(\d+\))?$/.test(c.nome) && !c.fluxos.length && !c.cargos.length && !c.sistemas.length && !c.recursos?.length;

/** Cópia do modelo nunca editada e ainda com o nome dado pelo atalho: só essa pode ser reaberta. */
function copiaIntocada(c: Cliente, id: IdModelo, nomeModelo: string): boolean {
  return c.origemModelo === id && c.fluxos.length > 0 && c.atualizadoEm === c.criadoEm &&
    c.nome.startsWith(nomeModelo) && /^( \(\d+\))?$/.test(c.nome.slice(nomeModelo.length));
}

/**
 * Cliente a abrir para a entrada pedida. Reaproveita a cópia intocada do mesmo modelo (ou o cliente
 * ainda em branco) para que repetir o link não acumule duplicatas; `clientes` volta igual nesse caso.
 * Um cliente renomeado ou editado nunca é reaberto como se fosse o exemplo.
 */
export function aplicarEntrada(clientes: Cliente[], entrada: Entrada): { clientes: Cliente[]; clienteId: string; fluxoId: string | null } {
  if (entrada.tipo === "novo") {
    const existente = clientes.find(emBranco);
    if (existente) return { clientes, clienteId: existente.id, fluxoId: null };
    const novo = criarCliente(nomeLivre(clientes, NOME_CLIENTE_NOVO));
    return { clientes: [...clientes, novo], clienteId: novo.id, fluxoId: null };
  }
  // No modelo com vários fluxos, o último é o ciclo completo (como na janela de modelos).
  const modelo = criarClienteDeModelo(entrada.id);
  const existente = clientes.find((c) => copiaIntocada(c, entrada.id, modelo.nome));
  if (existente) return { clientes, clienteId: existente.id, fluxoId: existente.fluxos.at(-1)!.id };
  return {
    clientes: criarCopiaModelo(clientes, modelo, nomeLivre(clientes, modelo.nome), true),
    clienteId: modelo.id,
    fluxoId: modelo.fluxos.at(-1)!.id,
  };
}
