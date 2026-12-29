"use client";

import RegistroSW from "@/components/RegistroSW";
import { useI18n } from "@/components/IdiomaProvider";
import { MAX_NOME } from "@/lib/limitesEntrada";
import { createContext, Fragment, useCallback, useContext, useEffect, useRef, useState } from "react";

type Pedido = { mensagem: string; inicial?: string; texto?: boolean; destrutivo?: boolean; escolha?: { titulo: string; principal: string; alternativa: string } };
type Abrir = (pedido: Pedido) => Promise<string | null>;
const Contexto = createContext<Abrir | null>(null);

export function DialogoProvider({ children }: { children: React.ReactNode }) {
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const resolver = useRef<((valor: string | null) => void) | null>(null);
  const abrir = useCallback<Abrir>((p) => {
    resolver.current?.(null);
    setPedido(p);
    return new Promise((resolve) => { resolver.current = resolve; });
  }, []);
  const fechar = useCallback((valor: string | null) => {
    resolver.current?.(valor);
    resolver.current = null;
    setPedido(null);
  }, []);
  useEffect(() => () => resolver.current?.(null), []);
  // O <Fragment> em volta de children não é enfeite: children vem do servidor e pode ainda estar pendente (chunk a caminho).
  // Se o React suspender direto no <div>, ele hidrata esse <div> duas vezes e acusa erro #418.
  return <Contexto.Provider value={abrir}><div className="contents" inert={pedido !== null}><Fragment>{children}</Fragment><RegistroSW /></div>{pedido && <Modal pedido={pedido} fechar={fechar} />}</Contexto.Provider>;
}

function Modal({ pedido, fechar }: { pedido: Pedido; fechar: (valor: string | null) => void }) {
  const { t } = useI18n();
  const [valor, setValor] = useState(pedido.inicial ?? "");
  const caixa = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const origem = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    caixa.current?.querySelector<HTMLElement>(pedido.texto ? "input" : 'button[type="submit"]')?.focus();
    return () => { document.body.style.overflow = overflow; if (origem?.isConnected) origem.focus(); };
  }, [pedido.texto]);
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-gray-900/40 p-4" onClick={(e) => { if (e.target === e.currentTarget) fechar(null); }}
    onKeyDown={(e) => {
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); fechar(null); }
      if (e.key === "Tab") {
        const itens = Array.from(caixa.current?.querySelectorAll<HTMLElement>("input, button:not(:disabled)") ?? []);
        const primeiro = itens[0], ultimo = itens[itens.length - 1];
        if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo?.focus(); }
        else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro?.focus(); }
      }
    }}>
    <form ref={caixa} role="dialog" aria-modal="true" aria-labelledby="dialogo-titulo" aria-describedby="dialogo-mensagem"
      className="w-full max-w-md rounded-lg border bg-white p-6 shadow-2xl" onSubmit={(e) => { e.preventDefault(); if (!pedido.texto || valor.trim()) fechar(pedido.texto ? valor.trim() : "confirmado"); }}>
      <h2 id="dialogo-titulo" className="text-lg font-semibold">{pedido.escolha?.titulo ?? (pedido.texto ? t("dialogo.definirNome") : pedido.destrutivo ? t("dialogo.confirmarExclusao") : t("dialogo.confirmarAcao"))}</h2>
      <p id="dialogo-mensagem" className="mt-3 max-h-[50vh] overflow-y-auto whitespace-pre-line break-words text-sm text-gray-600 [overflow-wrap:anywhere]">{pedido.mensagem}</p>
      {pedido.texto && <input autoComplete="off" maxLength={MAX_NOME} aria-label={t("dialogo.nome")} value={valor} onChange={(e) => setValor(e.target.value)} className="mt-4 w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => fechar(null)} className="rounded-md border px-4 py-2 text-sm focus-visible:ring-2 focus-visible:ring-blue-500">{t("comum.cancelar")}</button>
        {pedido.escolha && <button type="button" onClick={() => fechar("alternativa")} className="rounded-md border px-4 py-2 text-sm focus-visible:ring-2 focus-visible:ring-blue-500">{pedido.escolha.alternativa}</button>}
        <button type="submit" disabled={pedido.texto && !valor.trim()} className={`rounded-md px-4 py-2 text-sm font-medium text-white disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-blue-500 ${pedido.destrutivo ? "bg-red-600 hover:bg-red-700" : "bg-blue-600 hover:bg-blue-700"}`}>{pedido.escolha?.principal ?? (pedido.destrutivo ? t("comum.excluir") : t("comum.confirmar"))}</button>
      </div>
    </form>
  </div>;
}

export function useDialogo() {
  const abrir = useContext(Contexto);
  if (!abrir) throw new Error("useDialogo requer DialogoProvider");
  return {
    escolher: (mensagem: string, escolha: NonNullable<Pedido["escolha"]>) => abrir({ mensagem, escolha }),
    pedirTexto: (mensagem: string, inicial?: string) => abrir({ mensagem, inicial, texto: true }),
    confirmar: async (mensagem: string, destrutivo = true) => (await abrir({ mensagem, destrutivo })) !== null,
  };
}
