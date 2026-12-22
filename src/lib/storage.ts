import { criarDadosExemplo } from "./exemplo.ts";

/** O exemplo do app abre com Início → … → Fim (UX-18); os testes unitários usam o exemplo puro. */
const exemploDoApp = () => criarDadosExemplo({ comMarcos: true });
import { resolverDadosIniciais } from "./migracao.ts";
import type { DadosApp } from "./tipos.ts";

const DB_NAME = "ops-blueprint-br";
const DB_VERSION = 1;
const STORE = "workflow";
/** Registros da v0.1 e da v0.2. Só são lidos (para migrar); nunca são apagados nem sobrescritos. */
const CHAVE_V01 = "main";
const CHAVE_V02 = "dados-v2";
const CHAVE_V03 = "dados-v3";

let conexao: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (conexao) return conexao;
  // Se a abertura falhar de forma síncrona, a próxima tentativa deve poder abrir o banco.
  const req = indexedDB.open(DB_NAME, DB_VERSION);
  conexao = new Promise((resolve, reject) => {
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      const atual = conexao;
      const invalidar = () => {
        if (conexao === atual) conexao = null;
      };
      db.onversionchange = () => {
        invalidar();
        db.close();
      };
      db.onclose = invalidar;
      resolve(db);
    };
    req.onerror = () => {
      conexao = null;
      reject(req.error);
    };
  });
  return conexao;
}

function ler(db: IDBDatabase, chave: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readonly").objectStore(STORE).get(chave);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// ---------- cópia síncrona para o fechar-da-aba ----------
// IndexedDB é assíncrono e pode não terminar quando a aba fecha logo após uma edição (atraso de 400 ms).
// Uma cópia só prevalece se for mais recente ou se faltar um registro legível.
export const CHAVE_PENDENTE = "opsbp:pendente:v1";
type Chaveiro = Pick<Storage, "getItem" | "setItem" | "removeItem">;
function chaveiroPadrao(): Chaveiro | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function guardarPendente(dados: DadosApp, s: Chaveiro | null = chaveiroPadrao()): boolean {
  try {
    if (!s) return false;
    s.setItem(CHAVE_PENDENTE, JSON.stringify(dados));
    return true;
  } catch {
    return false;
  }
}

export function lerPendente(s: Chaveiro | null = chaveiroPadrao()): unknown {
  try {
    const bruto = s?.getItem(CHAVE_PENDENTE);
    return bruto ? JSON.parse(bruto) : undefined;
  } catch {
    return undefined;
  }
}

export function limparPendente(s: Chaveiro | null = chaveiroPadrao()): void {
  try {
    s?.removeItem(CHAVE_PENDENTE);
  } catch {
    /* sem localStorage: nada a limpar */
  }
}

export function revisaoDe(valor: unknown): number {
  const r = (valor as { revisao?: unknown } | null)?.revisao;
  return typeof r === "number" && Number.isSafeInteger(r) && r >= 0 ? r : 0;
}

export function escolherDados(v03: unknown, pendente: unknown, v02?: unknown, v01?: unknown) {
  const base = revisaoDe(v03);
  const banco = () => resolverDadosIniciais(v03, v02, v01, exemploDoApp);
  let copia;
  if (pendente != null) {
    try {
      copia = resolverDadosIniciais(pendente, undefined, undefined, exemploDoApp);
    } catch { /* Uma cópia inválida não substitui o banco. */ }
  }
  const revisao = revisaoDe(pendente);
  // Muitas teclas em uma aba desatualizada não lhe dão prioridade sobre outra aba.
  const origem = pendente as { base?: number; aba?: string } | null;
  const compativel = origem?.base === undefined || origem.base === base ||
    (origem.aba && origem.aba === (v03 as Partial<Registro> | null)?.aba);
  if (copia && ((compativel && revisao > base) || (v03 == null && v02 == null && v01 == null))) {
    return { ...copia, recuperado: true, base, revisao };
  }
  try {
    return { ...banco(), recuperado: false, base, revisao: base };
  } catch (erro) {
    if (!copia) throw erro;
    return { ...copia, recuperado: true, base, revisao: Math.max(base, revisao) };
  }
}

export async function carregarDados() {
  let v03, v02, v01;
  try {
    const db = await openDB();
    v03 = await ler(db, CHAVE_V03);
    if (v03 == null) v02 = await ler(db, CHAVE_V02);
    if (v03 == null && v02 == null) v01 = await ler(db, CHAVE_V01);
  } catch (erro) {
    const carga = escolherDados(undefined, lerPendente());
    if (!carga.recuperado) throw erro;
    return carga;
  }
  return escolherDados(v03, lerPendente(), v02, v01);
}

export type Registro = DadosApp & { revisao: number; aba: string };

export async function salvarDados(dados: Registro, base: number): Promise<"salvo" | "conflito" | "erro"> {
  try {
    const db = await openDB();
    return await new Promise<"salvo" | "conflito" | "erro">((resolve) => {
      // A transação exclusiva mantém a leitura e a escrita indivisíveis entre abas.
      const tx = db.transaction(STORE, "readwrite");
      const registros = tx.objectStore(STORE);
      const leitura = registros.get(CHAVE_V03);
      let conflito = false;
      leitura.onsuccess = () => {
        conflito = revisaoDe(leitura.result) !== base || dados.revisao <= base;
        if (!conflito) registros.put(dados, CHAVE_V03);
      };
      tx.oncomplete = () => {
        const copia = lerPendente() as Partial<Registro> | undefined;
        if (!conflito && copia && (revisaoDe(copia) <= base ||
          (copia.aba === dados.aba && revisaoDe(copia) <= dados.revisao))) limparPendente();
        resolve(conflito ? "conflito" : "salvo");
      };
      tx.onabort = () => resolve("erro");
    });
  } catch {
    return "erro";
  }
}

export async function dadosDeResgate(lerBanco = lerDadosBrutos, lerCopia = lerPendente) {
  const emergencia = lerCopia();
  const banco = await lerBanco().catch(() => undefined);
  if (banco === undefined && emergencia === undefined) throw new Error("Nenhum dado disponível para resgate.");
  return { banco, emergencia };
}

/**
 * v0.7.0 — Pede ao navegador armazenamento persistente: sem isso, sob pouco espaço em disco, o
 * IndexedDB pode ser apagado sem aviso (os dados só existem aqui). Não bloqueia nem mostra nada;
 * devolve se ficou persistente (ou null se o navegador não oferece a API).
 */
export async function pedirArmazenamentoPersistente(
  storage: { persisted?: () => Promise<boolean>; persist?: () => Promise<boolean> } | undefined =
    typeof navigator !== "undefined" ? navigator.storage : undefined,
): Promise<boolean | null> {
  try {
    if (!storage?.persist) return null;
    if (storage.persisted && (await storage.persisted())) return true;
    return await storage.persist();
  } catch {
    return null;
  }
}

// ---------- registros auxiliares (F3): modelos do usuário e marca do consultor ----------
// Mesmo banco e mesmo object store, chaves próprias; não tocam em "dados-v3".
export const CHAVE_MODELOS_USUARIO = "modelos-usuario-v1";
export const CHAVE_MARCA_CONSULTOR = "marca-consultor-v1";

export async function lerRegistro(chave: string): Promise<unknown> {
  const db = await openDB();
  return ler(db, chave);
}

export async function gravarRegistro(chave: string, valor: unknown): Promise<boolean> {
  try {
    const db = await openDB();
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(valor, chave);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    });
  } catch {
    return false;
  }
}

/** Leitura direta: nenhuma validação, migração ou cópia pendente interfere na exportação. */
export async function lerDadosBrutos(): Promise<unknown> {
  for (const chave of [CHAVE_V03, CHAVE_V02, CHAVE_V01]) {
    const valor = await lerRegistro(chave);
    if (valor !== undefined) return valor;
  }
  throw new Error("Nenhum registro encontrado.");
}
export const CHAVE_QUARENTENA = "quarentena-v1";
export const CHAVE_ULTIMO_BACKUP = "ultimo-backup-v1";
