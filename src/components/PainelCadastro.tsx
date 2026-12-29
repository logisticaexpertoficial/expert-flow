"use client";

import { foco } from "@/lib/foco";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { CADASTROS, useBlueprint, useClienteAtual } from "@/lib/store";
import { useI18n } from "./IdiomaProvider";
import Gente from "./Gente";
import Recursos from "./Recursos";
import Sistemas from "./Sistemas";


/** Há um diálogo modal (nome, confirmação, modelos) por cima: ele tem a vez. */
const haModal = () => document.querySelector("[aria-modal=true]") !== null;
/** Esc pertence a um diálogo não modal (ex.: edição rápida) quando o foco está nele. */
const focoEmDialogo = () => !!(document.activeElement as Element | null)?.closest("[role=dialog]");

/**
 * Cadastros (Gente, Recursos, Sistemas) num painel lateral SOBRE o canvas: o desenho do fluxo continua
 * na tela e o usuário volta a ele com Esc, X ou um clique fora. Um único padrão para todo cadastro.
 */
export default function PainelCadastro() {
  const { t } = useI18n();
  const cadastro = useBlueprint((s) => s.cadastro);
  const selecionar = useBlueprint((s) => s.selecionar);
  const cliente = useClienteAtual();
  const caixa = useRef<HTMLElement>(null);
  const origem = useRef<HTMLElement | null>(null);
  const aberto = cadastro !== null && !!cliente;

  // Foco entra no painel ao abrir e volta a quem abriu ao fechar.
  useEffect(() => {
    if (!aberto) return;
    origem.current = document.activeElement as HTMLElement | null;
    caixa.current?.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus({ preventScroll: true });
    return () => {
      const o = origem.current;
      if (o?.isConnected && !o.closest("[data-painel-cadastro]")) o.focus({ preventScroll: true });
    };
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    const fechar = () => selecionar({ cadastro: null });
    const tecla = (e: KeyboardEvent) => {
      // v0.5.9: Esc num campo que trata a tecla (ex.: desfazer renomear tipo) não fecha o painel.
      if (e.key !== "Escape" || haModal() || focoEmDialogo()) return;
      if ((e.target as Element | null)?.closest?.("[data-esc-local]")) return;
      e.stopPropagation();
      fechar();
    };
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Element | null;
      if (!alvo || haModal()) return;
      if (caixa.current?.contains(alvo) || alvo.closest?.("[data-abre-cadastro], [role=dialog]")) return;
      fechar();
    };
    window.addEventListener("keydown", tecla, true);
    document.addEventListener("pointerdown", fora, true);
    return () => {
      window.removeEventListener("keydown", tecla, true);
      document.removeEventListener("pointerdown", fora, true);
    };
  }, [aberto, selecionar]);

  if (!aberto || !cliente) return null;
  const atual = CADASTROS.find((c) => c.id === cadastro)!;

  return (
    <aside
      ref={caixa}
      data-painel-cadastro
      data-testid="painel-cadastro"
      aria-label={`${atual.label} ${t("cadastro.painelDe")} ${cliente.nome}`}
      className="painel-cadastro absolute inset-y-0 right-0 z-30 flex w-full flex-col border-l bg-white shadow-2xl sm:w-[460px] print:hidden"
    >
      <div className="flex items-center gap-2 border-b px-4 py-2">
        <span className="min-w-0 truncate text-xs text-gray-500 max-sm:hidden" title={cliente.nome}>
          {cliente.nome}
        </span>
        <span aria-hidden="true" className="text-gray-300 max-sm:hidden">›</span>
        <div role="tablist" aria-label={t("cadastro.cliente")} className="flex shrink-0 rounded-lg bg-gray-100 p-0.5">
          {CADASTROS.map((c) => (
            <button
              key={c.id}
              role="tab"
              aria-selected={c.id === cadastro}
              onClick={() => selecionar({ cadastro: c.id })}
              className={`rounded-md px-2.5 py-1 text-sm ${foco} ${c.id === cadastro ? "bg-white font-semibold text-gray-900 shadow-sm ring-1 ring-gray-200" : "text-gray-600 hover:text-gray-900"}`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => selecionar({ cadastro: null })}
          aria-label={t("cadastro.fechar")}
          title={t("cadastro.voltar")}
          className={`ml-auto shrink-0 rounded-md p-1.5 text-gray-600 hover:bg-gray-100 hover:text-gray-900 ${foco}`}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div role="tabpanel" aria-label={atual.label} className="min-h-0 flex-1 overflow-auto">
        {cadastro === "gente" ? <Gente /> : cadastro === "recursos" ? <Recursos /> : <Sistemas />}
      </div>
    </aside>
  );
}
