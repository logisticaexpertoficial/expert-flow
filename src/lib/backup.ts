import { textoExcedeLimite, ERRO_TAMANHO, limitarTextosImportados } from "./limitesEntrada.ts";
import { versaoApp } from "./versao.ts";
import { agoraISO } from "./id.ts";
import { clientesParaVersaoAtual, ehFormatoV01, migrarV01 } from "./migracao.ts";
import { duplicarCliente } from "./operacoes.ts";
import type { Cliente } from "./tipos.ts";
import { VERSAO_DADOS } from "./tipos.ts";
import type { Resultado } from "./validacao.ts";

export const APP_BACKUP = "ops-blueprint-br";

export type ArquivoBackup = {
  app: typeof APP_BACKUP;
  versao: number;
  appVersao: string;
  escopo: "tudo" | "cliente";
  exportadoEm: string;
  clientes: Cliente[];
};

export function gerarBackup(clientes: Cliente[], escopo: ArquivoBackup["escopo"]): ArquivoBackup {
  return { app: APP_BACKUP, versao: VERSAO_DADOS, appVersao: versaoApp, escopo, exportadoEm: agoraISO(), clientes };
}

export function nomeArquivoBackup(escopo: ArquivoBackup["escopo"], nomeCliente?: string): string {
  const data = new Date().toISOString().slice(0, 10);
  const slug = (nomeCliente ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return escopo === "cliente" && slug ? `expert-flow-${slug}-${data}.json` : `expert-flow-backup-${data}.json`;
}

/**
 * Lê o texto de um arquivo de backup. Aceita backups da v0.3, da v0.2 (migrados na hora)
 * e o formato antigo { nodes, edges } da v0.1.
 */
export function lerBackup(texto: string): Resultado<Cliente[]> {
  if (textoExcedeLimite(texto)) return { ok: false, erros: [ERRO_TAMANHO] };
  let bruto: unknown;
  try {
    bruto = limitarTextosImportados(JSON.parse(texto));
  } catch {
    return { ok: false, erros: ["O arquivo não é um JSON válido."] };
  }
  if (ehFormatoV01(bruto)) {
    const migrado = migrarV01(bruto);
    return migrado ? { ok: true, valor: migrado.clientes } : { ok: false, erros: ["Formato v0.1 inválido."] };
  }
  if (typeof bruto !== "object" || bruto === null || Array.isArray(bruto)) {
    return { ok: false, erros: ["O arquivo não é um backup do Expert Flow."] };
  }
  const b = bruto as Record<string, unknown>;
  if (b.app !== APP_BACKUP) return { ok: false, erros: ["O arquivo não é um backup do Expert Flow (campo \"app\" ausente)."] };
  if (typeof b.versao !== "number" || b.versao > VERSAO_DADOS) {
    return { ok: false, erros: [`Versão de backup não suportada: ${String(b.versao)}. Atualize o Expert Flow.`] };
  }
  const clientes = clientesParaVersaoAtual(b.versao, b.clientes);
  if (!clientes.ok) return clientes;
  if (clientes.valor.length === 0) return { ok: false, erros: ["O backup não contém clientes."] };
  return clientes;
}

/**
 * Junta clientes importados aos existentes sem apagar nada:
 * se o id já existe, o importado entra como cópia, com id novo e sufixo "(importado)".
 */
export function mesclarClientes(existentes: Cliente[], importados: Cliente[]) {
  const ids = new Set(existentes.map((c) => c.id));
  let comoCopia = 0;
  const novos = importados.map((c) => {
    if (!ids.has(c.id)) {
      ids.add(c.id);
      return c;
    }
    comoCopia++;
    const copia = duplicarCliente(c, `${c.nome} (importado)`);
    ids.add(copia.id);
    return copia;
  });
  return { clientes: [...existentes, ...novos], adicionados: novos.length, comoCopia };
}

/** Aviso informativo: versões antigas do arquivo continuam aceitas. */
export function avisoVersaoBackup(texto: string): string | null {
  try {
    const b = JSON.parse(texto);
    if (b?.app !== APP_BACKUP || typeof b.appVersao !== "string" || !/^\d+\.\d+\.\d+$/.test(b.appVersao)) return null;
    const origem = b.appVersao.split(".").map(Number);
    const atual = versaoApp.split(".").map(Number);
    for (let i = 0; i < 3; i++) {
      if (origem[i] > atual[i]) return `Este backup foi exportado por uma versão mais nova (${b.appVersao}). Alguns campos podem não ser reconhecidos nesta versão (${versaoApp}).`;
      if (origem[i] < atual[i]) return null;
    }
  } catch { /* O leitor de backup informa erros de formato. */ }
  return null;
}
