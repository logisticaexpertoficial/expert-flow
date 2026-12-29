"use client";

import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { CHAVE_IDIOMA, definirIdiomaAtivo, detectarIdiomaInicial, IDIOMA_PADRAO, traduzir, type Chave, type Idioma, type Traduzir, type Vars } from "@/lib/i18n";

type Valor = { idioma: Idioma; definirIdioma: (idioma: Idioma) => void };

const Contexto = createContext<Valor>({ idioma: IDIOMA_PADRAO, definirIdioma: () => {} });

/** Rotas cujo título é próprio de outra tela ("Expert Flow" nos dois idiomas, ou montado pela página). */
const SEM_TITULO = ["/app", "/relatorio", "/compartilhar"];

function metadadosDaRota(rota: string): { titulo: Chave | null; descricao: Chave } {
  if (rota === "/") return { titulo: "meta.inicio.titulo", descricao: "meta.inicio.descricao" };
  return { titulo: SEM_TITULO.includes(rota) ? null : "meta.naoEncontrada.titulo", descricao: "meta.app.descricao" };
}

export function IdiomaProvider({ children }: { children: React.ReactNode }) {
  // Começa sempre em pt-BR, igual ao HTML do servidor (sem React #418).
  const [idioma, setIdioma] = useState<Idioma>(IDIOMA_PADRAO);
  const rota = usePathname();

  const aplicar = useCallback((novo: Idioma) => {
    definirIdiomaAtivo(novo);
    setIdioma(novo);
  }, []);

  useEffect(() => {
    let salvo: string | null = null;
    try { salvo = localStorage.getItem(CHAVE_IDIOMA); } catch { /* Sem armazenamento: vale o navegador. */ }
    aplicar(detectarIdiomaInicial(salvo, navigator.languages?.length ? navigator.languages : [navigator.language]));
  }, [aplicar]);

  // Só o clique grava: visitar a página não escreve nada no navegador.
  const definirIdioma = useCallback((novo: Idioma) => {
    try { localStorage.setItem(CHAVE_IDIOMA, novo); } catch { /* Vale só nesta aba. */ }
    aplicar(novo);
  }, [aplicar]);

  useEffect(() => {
    document.documentElement.lang = idioma;
    const { titulo, descricao } = metadadosDaRota(rota);
    const atualizar = () => {
      if (titulo && document.title !== traduzir(idioma, titulo)) document.title = traduzir(idioma, titulo);
      const textoDescricao = traduzir(idioma, descricao);
      const metas = document.querySelectorAll('meta[name="description"]');
      if (metas.length > 1) {
        for (let i = 0; i < metas.length - 1; i++) metas[i].remove();
      }
      const meta = metas[metas.length - 1];
      if (meta && meta.getAttribute("content") !== textoDescricao) meta.setAttribute("content", textoDescricao);
    };
    atualizar();
    // O Next pode reescrever o <head> depois da navegação.
    const observador = new MutationObserver(atualizar);
    observador.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observador.disconnect();
  }, [idioma, rota]);

  const valor = useMemo(() => ({ idioma, definirIdioma }), [idioma, definirIdioma]);
  return <Contexto.Provider value={valor}><Fragment>{children}</Fragment></Contexto.Provider>;
}

/** Assina o idioma. Todo componente que mostra texto traduzido precisa chamar, para redesenhar na troca. */
export function useI18n(): { idioma: Idioma; t: Traduzir; definirIdioma: (idioma: Idioma) => void } {
  const { idioma, definirIdioma } = useContext(Contexto);
  const t = useCallback((chave: Chave, vars?: Vars) => traduzir(idioma, chave, vars), [idioma]);
  return { idioma, t, definirIdioma };
}

/** Texto traduzido dentro de um server component. */
export function T({ k, vars }: { k: Chave; vars?: Vars }) {
  const { t } = useI18n();
  return <>{t(k, vars)}</>;
}
