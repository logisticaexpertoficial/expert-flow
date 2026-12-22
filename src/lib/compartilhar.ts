import { textoExcedeLimite, ERRO_TAMANHO, LIMITE_ARQUIVO, limitarTextosImportados } from "./limitesEntrada.ts";
import { APP_BACKUP } from "./backup.ts";
import { agoraISO } from "./id.ts";
import { lerMarca, marcaPreenchida, marcaSemLogo, type MarcaConsultor } from "./marca.ts";
import { clientesParaVersaoAtual } from "./migracao.ts";
import type { Cliente, Fluxo } from "./tipos.ts";
import { VERSAO_DADOS } from "./tipos.ts";
import type { Resultado } from "./validacao.ts";

// Visão compartilhada só-leitura (F2).
// Modelo: o consultor gera um PACOTE com um fluxo (+ subprocessos que ele referencia e só os
// cargos/sistemas usados) e o entrega de duas formas, ambas offline:
//  1. link  /compartilhar#p=<base64url(deflate(JSON))>  — o dado vai no fragmento (#), que o
//     navegador nunca envia ao servidor; abrir o link não grava nada no navegador do cliente;
//  2. arquivo .obp (JSON do mesmo pacote), aberto na mesma página por "Abrir arquivo".
// A página /compartilhar não importa o store nem o IndexedDB: é só leitura por construção.

export const TIPO_COMPARTILHAMENTO = "compartilhamento";
export const PARAM_HASH = "p";
/** Acima disso o link ainda funciona no Chrome, mas apps de mensagem costumam cortar: sugerir o .obp. */
export const LIMITE_LINK_RECOMENDADO = 8000;

export type PacoteCompartilhado = {
  app: typeof APP_BACKUP;
  tipo: typeof TIPO_COMPARTILHAMENTO;
  versao: number;
  geradoEm: string;
  fluxoId: string;
  cliente: Cliente;
  /** Marca do consultor para a capa (F3). Opcional: pacotes F2 não têm. */
  consultor?: MarcaConsultor;
  /** true = gerado sem imagens (logos) para caber num link curto. */
  leve?: boolean;
  /** true = modo "Compartilhável": R$/h, mensalidades e custos de recursos foram REMOVIDOS dos dados (não só ocultados). */
  semCustos?: boolean;
};

export type OpcoesPacote = { consultor?: MarcaConsultor | null; leve?: boolean; semCustos?: boolean };

/**
 * Devolve uma CÓPIA do cliente sem nenhum valor monetário: R$/h dos cargos e manual das etapas,
 * mensalidade e custo por uso dos sistemas, custo/hora, custo mensal e horas de referência dos recursos.
 * Tempos, frequências, modos, nomes e relações continuam (as horas seguem calculáveis).
 * Pura: nunca altera o cliente original nem as fórmulas de `custos.ts`.
 */
export function removerCustos(cliente: Cliente): Cliente {
  const c = structuredClone(cliente);
  c.cargos = c.cargos.map((x) => ({ ...x, custoHora: 0 }));
  c.sistemas = c.sistemas.map((x) => ({ ...x, custoMensal: 0, custoPorUso: null }));
  c.recursos = (c.recursos ?? []).map((x) => ({ ...x, custoHora: null, custoMensal: null, horasReferencia: null }));
  for (const f of c.fluxos) {
    delete f.investimentoUnico; // valor monetário: nunca viaja no pacote "sem custos"
    for (const cen of [f.atual, f.proposto]) {
      if (!cen) continue;
      for (const n of cen.nodes) if (n.data) {
        n.data.custoHoraManual = null;
        if ("custoHora" in n.data) delete n.data.custoHora;
      }
    }
  }
  return c;
}

export type Compartilhado = { pacote: PacoteCompartilhado; cliente: Cliente; fluxo: Fluxo };

/** Fluxo pedido + todos os fluxos alcançados por subprocessos (Atual e Proposto), sem ciclos. */
export function fluxosNecessarios(cliente: Cliente, fluxoId: string): Fluxo[] {
  const ids: string[] = [];
  const visitar = (id: string) => {
    if (ids.includes(id)) return;
    const f = cliente.fluxos.find((x) => x.id === id);
    if (!f) return;
    ids.push(id);
    for (const n of [...f.atual.nodes, ...(f.proposto?.nodes ?? [])])
      if (n.type === "subprocesso" && n.data.fluxoRefId) visitar(n.data.fluxoRefId);
  };
  visitar(fluxoId);
  return ids.map((id) => cliente.fluxos.find((f) => f.id === id)!);
}

/** Monta o pacote só com o necessário (nada de outros fluxos do cliente). Não altera o cliente. */
export function criarPacote(cliente: Cliente, fluxoId: string, opcoes: OpcoesPacote = {}): PacoteCompartilhado {
  const fluxos = fluxosNecessarios(cliente, fluxoId);
  if (!fluxos.length) throw new Error("Fluxo não encontrado no cliente.");
  const nos = fluxos.flatMap((f) => [...f.atual.nodes, ...(f.proposto?.nodes ?? [])]);
  const cargos = new Set([...nos.map((n) => n.data.cargoId), ...nos.flatMap((n) => n.data.envolvidosIds ?? [])].filter(Boolean));
  const sistemas = new Set(nos.flatMap((n) => n.data.sistemaIds ?? []));
  const recursos = new Set(nos.flatMap((n) => n.data.recursoIds ?? []));
  const reduzido: Cliente = structuredClone({
    ...cliente,
    cargos: cliente.cargos.filter((c) => cargos.has(c.id)),
    sistemas: cliente.sistemas.filter((s) => sistemas.has(s.id)),
    recursos: (cliente.recursos ?? []).filter((r) => recursos.has(r.id)),
    fluxos,
  });
  if (opcoes.leve) {
    reduzido.sistemas = reduzido.sistemas.map((s) => ({ ...s, logo: null }));
  }
  const final = opcoes.semCustos ? removerCustos(reduzido) : reduzido;
  const pacote: PacoteCompartilhado = { app: APP_BACKUP, tipo: TIPO_COMPARTILHAMENTO, versao: VERSAO_DADOS, geradoEm: agoraISO(), fluxoId, cliente: final };
  if (opcoes.semCustos) pacote.semCustos = true;
  if (marcaPreenchida(opcoes.consultor)) pacote.consultor = opcoes.leve ? marcaSemLogo(lerMarca(opcoes.consultor)) : lerMarca(opcoes.consultor);
  if (opcoes.leve) pacote.leve = true;
  return pacote;
}

/** Valida um pacote vindo de link ou arquivo (mesma validação do backup). */
export function lerPacote(bruto: unknown): Resultado<Compartilhado> {
  if (!bruto || typeof bruto !== "object") return { ok: false, erros: ["Conteúdo inválido."] };
  const p = bruto as Partial<PacoteCompartilhado>;
  if (p.app !== APP_BACKUP || p.tipo !== TIPO_COMPARTILHAMENTO)
    return { ok: false, erros: ["Este conteúdo não é um compartilhamento do Expert Flow."] };
  const r = clientesParaVersaoAtual(p.versao, [p.cliente]);
  if (!r.ok) return r;
  // Pacote "sem custos": reaplica a remoção na leitura, então um arquivo adulterado nunca mostra R$.
  const cliente = p.semCustos === true ? removerCustos(r.valor[0]) : r.valor[0];
  const fluxo = cliente.fluxos.find((f) => f.id === p.fluxoId);
  if (!fluxo) return { ok: false, erros: ["O fluxo compartilhado não está no pacote."] };
  const consultor = lerMarca(p.consultor);
  const pacote: PacoteCompartilhado = { ...(p as PacoteCompartilhado), cliente };
  if (p.semCustos !== true) delete pacote.semCustos;
  if (marcaPreenchida(consultor)) pacote.consultor = consultor;
  else delete pacote.consultor;
  return { ok: true, valor: { pacote, cliente, fluxo } };
}

export function lerPacoteTexto(texto: string): Resultado<Compartilhado> {
  if (textoExcedeLimite(texto)) return { ok: false, erros: [ERRO_TAMANHO] };
  try {
    return lerPacote(limitarTextosImportados(JSON.parse(texto)));
  } catch {
    return { ok: false, erros: ["Arquivo não é um JSON válido."] };
  }
}

// ---------- base64url + deflate (CompressionStream: navegador e Node 18+) ----------

function paraBase64url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function deBase64url(s: string): Uint8Array {
  const b = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b + "=".repeat((4 - (b.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

class LimiteExcedido extends Error {}

/** Lê o stream em pedaços e aborta assim que a saída passa de `maximo` bytes (proteção contra "zip bomb"). */
async function transformar(bytes: Uint8Array, t: CompressionStream | DecompressionStream, maximo = Infinity): Promise<Uint8Array> {
  const leitor = new Blob([bytes as BlobPart]).stream().pipeThrough(t).getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > maximo) {
      await leitor.cancel().catch(() => undefined);
      throw new LimiteExcedido();
    }
    partes.push(value);
  }
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of partes) { out.set(p, pos); pos += p.byteLength; }
  return out;
}

export async function codificarPacote(p: PacoteCompartilhado): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(p));
  return paraBase64url(await transformar(json, new CompressionStream("deflate-raw")));
}

export async function decodificarPacote(codigo: string): Promise<Resultado<Compartilhado>> {
  const limpo = codigo.trim();
  if (limpo.length > LIMITE_ARQUIVO) return { ok: false, erros: [ERRO_TAMANHO] };
  try {
    const json = await transformar(deBase64url(limpo), new DecompressionStream("deflate-raw"), LIMITE_ARQUIVO);
    return lerPacoteTexto(new TextDecoder().decode(json));
  } catch (e) {
    if (e instanceof LimiteExcedido) return { ok: false, erros: [ERRO_TAMANHO] };
    return { ok: false, erros: ["Link de compartilhamento corrompido ou incompleto."] };
  }
}

/** Fragmento da URL ("#p=..."), lido da location.hash. */
export function codigoDoHash(hash: string): string | null {
  const m = new URLSearchParams(hash.replace(/^#/, "")).get(PARAM_HASH);
  return m || null;
}

export async function linkCompartilhamento(origem: string, p: PacoteCompartilhado): Promise<string> {
  return `${origem}/compartilhar#${PARAM_HASH}=${await codificarPacote(p)}`;
}

export function nomeArquivoCompartilhamento(fluxo: Fluxo): string {
  const slug = fluxo.nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return `${slug || "fluxo"}-${new Date().toISOString().slice(0, 10)}.obp`;
}
