"use client";

import { create } from "zustand";

// Fases recolhidas: preferência só do navegador (localStorage), nunca no modelo do fluxo.
// Chave = fluxo + fase (ids de fase dos modelos se repetem entre fluxos/clientes, ex.: "raia-1").
// Atual e Proposto compartilham os ids das fases, então recolher vale para os dois cenários.
export const CHAVE_FASES_RECOLHIDAS = "opsbp:fases-recolhidas:v1";

export function chaveFase(fluxoId: string, faseId: string): string {
  return `${fluxoId}::${faseId}`;
}

/** Ids das fases recolhidas de um fluxo, a partir do conjunto salvo. */
export function recolhidasDoFluxo(chaves: ReadonlySet<string>, fluxoId: string | null | undefined): Set<string> {
  const out = new Set<string>();
  if (!fluxoId) return out;
  const prefixo = `${fluxoId}::`;
  for (const k of chaves) if (k.startsWith(prefixo)) out.add(k.slice(prefixo.length));
  return out;
}

export function lerRecolhidas(texto: string | null): string[] {
  try {
    const v = texto ? JSON.parse(texto) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

type Estado = {
  ids: Set<string>;
  lido: boolean;
  carregar: () => void;
  /** `id` = chaveFase(fluxoId, faseId). */
  alternar: (id: string) => void;
};

export const useFasesRecolhidas = create<Estado>((set, get) => ({
  ids: new Set(),
  lido: false,
  carregar: () => {
    if (get().lido) return;
    let texto: string | null = null;
    try {
      texto = localStorage.getItem(CHAVE_FASES_RECOLHIDAS);
    } catch {
      /* sem armazenamento: vale só na sessão */
    }
    set({ ids: new Set(lerRecolhidas(texto)), lido: true });
  },
  alternar: (id) => {
    const ids = new Set(get().ids);
    if (ids.has(id)) ids.delete(id);
    else ids.add(id);
    set({ ids });
    try {
      localStorage.setItem(CHAVE_FASES_RECOLHIDAS, JSON.stringify([...ids]));
    } catch {
      /* idem */
    }
  },
}));
