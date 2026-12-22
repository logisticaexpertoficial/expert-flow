"use client";

import { create } from "zustand";
import { apagarChave, armazensDoNavegador, concluirLogin, lerChave, prepararLogin } from "./conexao.ts";

type EstadoIA = {
  conectada: boolean;
  erro: string | null;
  /** Texto que a pessoa escrevia quando saiu para o login; o diálogo o recupera ao abrir. */
  textoRecuperado: string | null;
  atualizar: () => void;
  conectar: (texto: string, lembrar: boolean) => Promise<void>;
  desconectar: (erro?: string) => void;
  /** Ao abrir a página: conclui o login, se for a volta dele. `true` = reabrir o Rascunho. */
  concluir: () => Promise<boolean>;
  usarTextoRecuperado: () => string | null;
};

export const chaveDaIA = (): string | null => {
  const a = armazensDoNavegador();
  return a ? lerChave(a) : null;
};

export const useIA = create<EstadoIA>((set, get) => ({
  conectada: false,
  erro: null,
  textoRecuperado: null,
  atualizar: () => set({ conectada: chaveDaIA() !== null }),
  conectar: async (texto, lembrar) => {
    const a = armazensDoNavegador();
    if (!a || !globalThis.crypto?.subtle) {
      set({ erro: "Este navegador bloqueia o armazenamento ou a conexão segura. A IA não pode ser conectada aqui." });
      return;
    }
    try {
      window.location.assign(await prepararLogin(a, window.location.origin, texto, lembrar));
    } catch {
      set({ erro: "Não foi possível iniciar a conexão neste navegador." });
    }
  },
  desconectar: (erro) => {
    const a = armazensDoNavegador();
    if (a) apagarChave(a);
    set({ conectada: false, erro: erro ?? null });
  },
  concluir: async () => {
    const a = armazensDoNavegador();
    if (!a) return false;
    const url = new URL(window.location.href);
    const r = await concluirLogin(a, url.searchParams);
    if (!r) return false;
    // O código não pode ficar no endereço nem no histórico.
    for (const p of ["code", "state", "error", "error_description"]) url.searchParams.delete(p);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    set({ conectada: chaveDaIA() !== null, erro: r.erro ?? null, textoRecuperado: r.texto });
    return true;
  },
  usarTextoRecuperado: () => {
    const t = get().textoRecuperado;
    if (t !== null) set({ textoRecuperado: null });
    return t;
  },
}));
