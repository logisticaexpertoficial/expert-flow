import { textoExcedeLimite, ERRO_TAMANHO, limitarTextosImportados } from "./limitesEntrada.ts";
import { APP_BACKUP } from "./backup.ts";
import { agoraISO } from "./id.ts";
import { lerMarca, marcaPreenchida, MARCA_VAZIA, type MarcaConsultor } from "./marca.ts";
import { lerModelosUsuario, type ModeloUsuario } from "./modelosUsuario.ts";
import { VERSAO_DADOS } from "./tipos.ts";
import type { Resultado } from "./validacao.ts";

// Punch 10 — Pacote do consultor (.obp-consultor): um arquivo com "Meus modelos" + a marca do consultor
// (nome, empresa, contato e logo), para levar o kit de trabalho para outro navegador/computador.
// Importar nunca apaga nada: modelos entram ao lado dos existentes; a marca só é trocada com confirmação.

export const TIPO_PACOTE_CONSULTOR = "pacote-consultor";
export const EXTENSAO_PACOTE_CONSULTOR = ".obp-consultor";

export type PacoteConsultor = {
  app: typeof APP_BACKUP;
  tipo: typeof TIPO_PACOTE_CONSULTOR;
  versao: number;
  geradoEm: string;
  modelos: ModeloUsuario[];
  marca: MarcaConsultor;
};

export type PacoteConsultorLido = { modelos: ModeloUsuario[]; marca: MarcaConsultor; descartados: number; geradoEm: string };

export function criarPacoteConsultor(modelos: ModeloUsuario[], marca: MarcaConsultor | null | undefined): PacoteConsultor {
  return {
    app: APP_BACKUP,
    tipo: TIPO_PACOTE_CONSULTOR,
    versao: VERSAO_DADOS,
    geradoEm: agoraISO(),
    modelos: structuredClone(modelos),
    marca: lerMarca(marca ?? MARCA_VAZIA),
  };
}

export function nomeArquivoPacoteConsultor(data = new Date()): string {
  return `consultor-${data.toISOString().slice(0, 10)}${EXTENSAO_PACOTE_CONSULTOR}`;
}

export function lerPacoteConsultor(texto: string): Resultado<PacoteConsultorLido> {
  if (textoExcedeLimite(texto)) return { ok: false, erros: [ERRO_TAMANHO] };
  let bruto: unknown;
  try {
    bruto = limitarTextosImportados(JSON.parse(texto));
  } catch {
    return { ok: false, erros: ["O arquivo não é um pacote do consultor válido (JSON ilegível)."] };
  }
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto))
    return { ok: false, erros: ["O arquivo não é um pacote do consultor."] };
  const b = bruto as Record<string, unknown>;
  if (b.app !== APP_BACKUP) return { ok: false, erros: ["O arquivo não é do Expert Flow."] };
  if (b.tipo !== TIPO_PACOTE_CONSULTOR) {
    const dica = b.tipo === "compartilhamento" ? " (é um fluxo compartilhado .obp — abra em Entregar › Abrir arquivo)" : Array.isArray(b.clientes) ? " (é um backup — use Importar backup)" : "";
    return { ok: false, erros: [`O arquivo não é um pacote do consultor${dica}.`] };
  }
  if (typeof b.versao !== "number" || b.versao > VERSAO_DADOS)
    return { ok: false, erros: [`Versão de pacote não suportada: ${String(b.versao)}. Atualize o Expert Flow.`] };
  const lista = Array.isArray(b.modelos) ? b.modelos : [];
  // Modelos de versões anteriores são migrados na leitura (mesma regra de "Meus modelos").
  const modelos = lerModelosUsuario(lista.map((m) => (m && typeof m === "object" ? { versao: b.versao, ...m } : m)));
  const marca = lerMarca(b.marca);
  if (!modelos.length && !marcaPreenchida(marca)) return { ok: false, erros: ["O pacote está vazio (sem modelos e sem marca)."] };
  return {
    ok: true,
    valor: { modelos, marca, descartados: lista.length - modelos.length, geradoEm: typeof b.geradoEm === "string" ? b.geradoEm : "" },
  };
}

/** Junta sem apagar: id já existente é mantido (não duplica ao importar o mesmo pacote duas vezes). */
export function mesclarModelos(existentes: ModeloUsuario[], importados: ModeloUsuario[]) {
  const ids = new Set(existentes.map((m) => m.id));
  const novos = importados.filter((m) => !ids.has(m.id));
  return { modelos: [...existentes, ...novos], novos: novos.length, repetidos: importados.length - novos.length };
}

/** A marca importada só troca a atual sem perguntar quando a atual está vazia ou é igual. */
export function marcaPrecisaConfirmar(atual: MarcaConsultor, importada: MarcaConsultor): boolean {
  if (!marcaPreenchida(importada) || !marcaPreenchida(atual)) return false;
  return JSON.stringify(lerMarca(atual)) !== JSON.stringify(lerMarca(importada));
}
