"use client";

import { create } from "zustand";

// Preferências de layout (chrome progressivo): navegação e painel ficam recolhidos por padrão
// e abrem sob demanda. Persistem no localStorage; a lente e a legenda valem só na sessão.

export const CHAVE_LAYOUT = "opsbp:layout:v1";

export type Layout = { nav: boolean; painel: boolean };

export const LAYOUT_PADRAO: Layout = { nav: false, painel: false };

/** Celular (até 640px, o breakpoint `sm` do Tailwind): navegação e painel viram sobreposições. */
export const CONSULTA_CELULAR = "(max-width: 640px)";
export function ehCelular(): boolean {
  try {
    return typeof window !== "undefined" && window.matchMedia(CONSULTA_CELULAR).matches;
  } catch {
    return false;
  }
}

/**
 * v0.6.1 — No celular a navegação e o painel começam sempre fechados (cobririam o desenho);
 * a preferência salva continua valendo no computador.
 */
export function layoutInicial(salvo: Layout, celular: boolean): Layout {
  return celular ? { nav: false, painel: false } : salvo;
}

/** No celular, abrir/fechar a navegação não sobrescreve a preferência do computador. */
export function layoutParaGravar(atual: Layout, salvo: Layout, celular: boolean): Layout {
  return celular ? { nav: salvo.nav, painel: salvo.painel } : atual;
}

export function lerLayout(texto: string | null): Layout {
  try {
    const v = texto ? (JSON.parse(texto) as Partial<Layout>) : {};
    return { nav: v.nav === true, painel: v.painel === true };
  } catch {
    return { ...LAYOUT_PADRAO };
  }
}

type EstadoPreferencias = Layout & {
  lido: boolean;
  /** Lente "Ver como cargo" (id do cargo) ou null. */
  lenteCargoId: string | null;
  /** Atividade em edição rápida no card. */
  editandoId: string | null;
  /** Diálogo "Modelos por área" aberto (só na sessão). */
  modelosAbertos: boolean;
  /** Diálogo "Rascunho a partir de texto" aberto (só na sessão). */
  rascunhoAberto: boolean;
  /** Diálogo "Criar proposto" (UX-30) aberto (só na sessão). */
  criarPropostoAberto: boolean;
  /** Diálogo "Ajuda e guias" aberto (só na sessão). */
  ajudaAberta: boolean;
  /** Fluxo pai de onde o usuário abriu um subprocesso pela tabela (para "Voltar"). */
  /** Ida pela tabela a um subprocesso: de onde veio (pai) e para onde foi (alvo). Só na sessão. */
  voltarPara: { fluxoId: string; nome: string; alvoId: string } | null;
  carregar: () => void;
  definir: (p: Partial<Layout>) => void;
  alternar: (k: keyof Layout) => void;
  definirLente: (id: string | null) => void;
  editar: (id: string | null) => void;
  abrirModelos: (v: boolean) => void;
  abrirRascunho: (v: boolean) => void;
  abrirCriarProposto: (v: boolean) => void;
  abrirAjuda: (v: boolean) => void;
  definirVoltar: (v: { fluxoId: string; nome: string; alvoId: string } | null) => void;
};

function gravar(l: Layout) {
  try {
    localStorage.setItem(CHAVE_LAYOUT, JSON.stringify(l));
  } catch {
    /* Sem armazenamento, a preferência vale nesta sessão. */
  }
}

export const usePreferencias = create<EstadoPreferencias>((set, get) => ({
  ...LAYOUT_PADRAO,
  lido: false,
  lenteCargoId: null,
  editandoId: null,
  modelosAbertos: false,
  rascunhoAberto: false,
  criarPropostoAberto: false,
  ajudaAberta: false,
  voltarPara: null,
  carregar: () => {
    if (get().lido) return;
    let texto: string | null = null;
    try {
      texto = localStorage.getItem(CHAVE_LAYOUT);
    } catch {
      /* idem */
    }
    set({ ...layoutInicial(lerLayout(texto), ehCelular()), lido: true });
  },
  definir: (p) => {
    set(p);
    const { nav, painel } = get();
    let salvo: Layout = { ...LAYOUT_PADRAO };
    try {
      salvo = lerLayout(localStorage.getItem(CHAVE_LAYOUT));
    } catch {
      /* idem */
    }
    gravar(layoutParaGravar({ nav, painel }, salvo, ehCelular()));
  },
  alternar: (k) => get().definir({ [k]: !get()[k] }),
  definirLente: (lenteCargoId) => set({ lenteCargoId }),
  editar: (editandoId) => set({ editandoId }),
  abrirModelos: (modelosAbertos) => set({ modelosAbertos }),
  abrirRascunho: (rascunhoAberto) => set({ rascunhoAberto }),
  abrirCriarProposto: (criarPropostoAberto) => set({ criarPropostoAberto }),
  abrirAjuda: (ajudaAberta) => set({ ajudaAberta }),
  definirVoltar: (voltarPara) => set({ voltarPara }),
}));

/** Rolagem de trackpad (dois dedos) = mover; roda do mouse e pinça (ctrl+roda) = zoom. */
export function ehRolagemDeTrackpad(e: { deltaMode: number; deltaX: number; deltaY: number; ctrlKey: boolean }): boolean {
  if (e.ctrlKey || e.deltaMode !== 0) return false;
  // Roda do mouse: passos inteiros grandes (≥ 50 px) só no eixo vertical.
  return e.deltaX !== 0 || !Number.isInteger(e.deltaY) || Math.abs(e.deltaY) < 50;
}
