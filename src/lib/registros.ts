"use client";

import { create } from "zustand";
import { lerMarca, MARCA_VAZIA, type MarcaConsultor } from "./marca.ts";
import { lerModelosUsuario, type ModeloUsuario } from "./modelosUsuario.ts";
import { marcaPreenchida } from "./marca.ts";
import { mesclarModelos, type PacoteConsultorLido } from "./pacoteConsultor.ts";
import { CHAVE_MARCA_CONSULTOR, CHAVE_MODELOS_USUARIO, gravarRegistro, lerRegistro } from "./storage.ts";

// Estado dos registros auxiliares do F3 (modelos do usuário e marca do consultor), gravados no IndexedDB.

type EstadoRegistros = {
  lido: boolean;
  erro: string | null;
  modelos: ModeloUsuario[];
  marca: MarcaConsultor;
  carregar: () => Promise<void>;
  salvarModelo: (m: ModeloUsuario) => Promise<boolean>;
  removerModelo: (id: string) => Promise<boolean>;
  salvarMarca: (m: MarcaConsultor) => Promise<boolean>;
  /** Importa um pacote do consultor: soma modelos (sem duplicar ids) e, se pedido, troca a marca. */
  importarPacote: (
    p: PacoteConsultorLido,
    trocarMarca: boolean,
  ) => Promise<{ ok: boolean; novos: number; repetidos: number; marcaTrocada: boolean }>;
};

export const useRegistros = create<EstadoRegistros>((set, get) => ({
  lido: false,
  erro: null,
  modelos: [],
  marca: { ...MARCA_VAZIA },
  carregar: async () => {
    if (get().lido) return;
    try {
      const [m, k] = await Promise.all([lerRegistro(CHAVE_MODELOS_USUARIO), lerRegistro(CHAVE_MARCA_CONSULTOR)]);
      set({ modelos: lerModelosUsuario(m), marca: lerMarca(k), lido: true, erro: null });
    } catch {
      set({ lido: true, erro: "Não foi possível ler os modelos e a marca deste navegador." });
    }
  },
  salvarModelo: async (m) => {
    // Nunca grava sobre uma lista não lida (apagaria os modelos já salvos).
    await get().carregar();
    if (get().erro) return false;
    const modelos = [...get().modelos, m];
    const ok = await gravarRegistro(CHAVE_MODELOS_USUARIO, modelos);
    if (ok) set({ modelos });
    return ok;
  },
  removerModelo: async (id) => {
    await get().carregar();
    if (get().erro) return false;
    const modelos = get().modelos.filter((m) => m.id !== id);
    const ok = await gravarRegistro(CHAVE_MODELOS_USUARIO, modelos);
    if (ok) set({ modelos });
    return ok;
  },
  salvarMarca: async (marca) => {
    await get().carregar();
    if (get().erro) return false;
    const limpa = lerMarca(marca);
    const ok = await gravarRegistro(CHAVE_MARCA_CONSULTOR, limpa);
    if (ok) set({ marca: limpa });
    return ok;
  },
  importarPacote: async (p, trocarMarca) => {
    await get().carregar();
    const falha = { ok: false, novos: 0, repetidos: 0, marcaTrocada: false };
    if (get().erro) return falha;
    const m = mesclarModelos(get().modelos, p.modelos);
    if (m.novos > 0) {
      if (!(await gravarRegistro(CHAVE_MODELOS_USUARIO, m.modelos))) return falha;
      set({ modelos: m.modelos });
    }
    let marcaTrocada = false;
    if (trocarMarca && marcaPreenchida(p.marca)) {
      const limpa = lerMarca(p.marca);
      if (!(await gravarRegistro(CHAVE_MARCA_CONSULTOR, limpa))) return { ...falha, novos: m.novos, repetidos: m.repetidos };
      set({ marca: limpa });
      marcaTrocada = true;
    }
    return { ok: true, novos: m.novos, repetidos: m.repetidos, marcaTrocada };
  },
}));
