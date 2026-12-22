"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { createStore, useStore } from "zustand";
import { tetoTituloAtividade } from "@/lib/lod";
import type { custoEtapa } from "@/lib/custos";
import type { ClasseCor } from "@/lib/coloracao";
import type { DeltaAtividade } from "@/lib/consolidado";
import type { Cliente, Cenario } from "@/lib/tipos";
import type { RollupFase } from "@/lib/fases";

/** Dados derivados do fluxo aberto que os cards usam (sem gravar nada nos nós). */
export type ValorCanvas = {
  previa?: { cliente: Cliente; cenario: Cenario; nomeCenario: "atual" | "proposto"; abrirFluxo: (id: string) => void };
  tetoTitulo: number;
  custos: Map<string, ReturnType<typeof custoEtapa>>;
  classes: Map<string, ClasseCor>;
  /** Consolidado de cada fase (nó interno "raia"): id → custo direto/mês, tempo do ciclo, atividades, incompletas. */
  rollupRaias: Map<string, RollupFase>;
  /** Só no Proposto: custo direto da fase − o do Atual (negativo = economia). Vazio sem Proposto. */
  deltaRaias: Map<string, number>;
  /** A2 — só no Proposto: atividade nova/alterada → custo direto proposto − atual (compararCenarios). Vazio sem Proposto. */
  deltaEtapas: Map<string, DeltaAtividade>;
  lenteCargoId: string | null;
  clienteCalculos?: Cliente;
  renomeacao?: ReturnType<typeof criarRenomeacao>;
};

export const ContextoCanvas = createContext<ValorCanvas>({
  tetoTitulo: 14,
  custos: new Map(),
  classes: new Map(),
  rollupRaias: new Map(),
  deltaRaias: new Map(),
  deltaEtapas: new Map(),
  lenteCargoId: null,
});

export const useContextoCanvas = () => useContext(ContextoCanvas);

export function criarRenomeacao() {
  return createStore<{ id: string | null; definir: (id: string | null) => void; fechar: () => void }>((set) => ({
    id: null, definir: (id) => set({ id }), fechar: () => set({ id: null }),
  }));
}

const semEdicao = criarRenomeacao();

export function useRenomeacao(id: string) {
  const { renomeacao = semEdicao } = useContextoCanvas();
  return useStore(renomeacao, (s) => s.id === id ? s.fechar : undefined);
}

/** Mede a fonte semibold com o mesmo espaçamento de tracking-tight dos dois resumos. */
export function useTetoTitulo(cenario?: Cenario | null) {
  const [fontePronta, definirFontePronta] = useState(false);
  useEffect(() => {
    let ativo = true;
    document.fonts.ready.then(() => { if (ativo) definirFontePronta(true); });
    return () => { ativo = false; };
  }, []);
  return useMemo(() => {
    if (!cenario) return 14;
    const ctx = fontePronta && document.createElement("canvas").getContext("2d");
    if (!ctx) return tetoTituloAtividade(cenario);
    ctx.font = `600 100px ${getComputedStyle(document.body).fontFamily}`;
    return tetoTituloAtividade(cenario, (palavra) => ctx.measureText(palavra).width / 100 - palavra.length * 0.025);
  }, [cenario, fontePronta]);
}
