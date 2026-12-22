import { logoValido } from "./logo.ts";

// F3 — Marca do consultor (nome, empresa, contato e logo) na capa do relatório e no compartilhamento.
// Fica no navegador do consultor (IndexedDB, chave própria) e viaja dentro do pacote compartilhado.

export type MarcaConsultor = {
  nome: string;
  empresa: string;
  contato: string;
  logo: string | null;
};

export const MARCA_VAZIA: MarcaConsultor = { nome: "", empresa: "", contato: "", logo: null };
const MAX_TEXTO = 120;

function texto(v: unknown): string {
  return typeof v === "string" ? v.trim().slice(0, MAX_TEXTO) : "";
}

export function lerMarca(bruto: unknown): MarcaConsultor {
  if (!bruto || typeof bruto !== "object") return { ...MARCA_VAZIA };
  const b = bruto as Partial<MarcaConsultor>;
  return { nome: texto(b.nome), empresa: texto(b.empresa), contato: texto(b.contato), logo: logoValido(b.logo) ? b.logo : null };
}

export function marcaPreenchida(m: MarcaConsultor | null | undefined): m is MarcaConsultor {
  return !!m && !!(m.nome || m.empresa || m.contato || m.logo);
}

/** Versão para o link leve: sem logo (imagem é o que mais pesa). */
export function marcaSemLogo(m: MarcaConsultor): MarcaConsultor {
  return { ...m, logo: null };
}
