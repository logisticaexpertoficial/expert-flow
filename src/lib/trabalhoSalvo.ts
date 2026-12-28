// v0.13.0 — Há trabalho salvo neste navegador? Leitura SOMENTE leitura, usada pela página inicial:
// não cria o banco, não grava nada e não carrega o editor.
const BANCO = "ops-blueprint-br";
const STORE = "workflow";
const CHAVES = ["dados-v3", "dados-v2", "main"];
/** Cópia de emergência (ver storage.ts); vale como trabalho salvo mesmo sem o banco. */
const CHAVE_PENDENTE = "opsbp:pendente:v1";

/** Formatos v0.2/v0.3 guardam `clientes`; o v0.1 guardava um único fluxo em `nodes`. */
export function temTrabalhoSalvo(registro: unknown): boolean {
  const r = registro as { clientes?: unknown; nodes?: unknown } | null | undefined;
  const lista = r?.clientes ?? r?.nodes;
  return Array.isArray(lista) && lista.length > 0;
}

function abrirSemCriar(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    const pedido = indexedDB.open(BANCO);
    // Só dispara quando o banco não existe: abortar desfaz a criação.
    pedido.onupgradeneeded = () => pedido.transaction?.abort();
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = (e) => { e.preventDefault(); resolve(null); };
  });
}

function ler(db: IDBDatabase, chave: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const pedido = db.transaction(STORE, "readonly").objectStore(STORE).get(chave);
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

export async function haTrabalhoSalvo(): Promise<boolean> {
  try {
    if (temTrabalhoSalvo(JSON.parse(localStorage.getItem(CHAVE_PENDENTE) ?? "null"))) return true;
  } catch { /* Sem localStorage ou cópia ilegível: vale o banco. */ }
  try {
    const db = await abrirSemCriar();
    if (!db) return false;
    try {
      if (!db.objectStoreNames.contains(STORE)) return false;
      for (const chave of CHAVES) if (temTrabalhoSalvo(await ler(db, chave))) return true;
      return false;
    } finally {
      db.close();
    }
  } catch {
    return false;
  }
}
