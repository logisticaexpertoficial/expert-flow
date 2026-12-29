"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { buscarAtividades, comandosDisponiveis, filtrarComandos, itensDeAtividade, type IdComando } from "@/lib/busca";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { useI18n } from "./IdiomaProvider";
import { foco } from "@/lib/foco";
import type { Cenario, Cliente } from "@/lib/tipos";
import { useFocoNoModal } from "./useFocoNoModal";

/**
 * UX-29: Ctrl/Cmd + K abre uma busca única: ir a uma atividade (seleciona e centraliza) ou abrir uma tela.
 * Só navega; não grava nem exclui nada. O foco fica preso na caixa e volta ao ponto de origem ao fechar.
 */
export default function PaletaComandos({ cliente, cenario, visao, temProposto, onAtividade, onComando }: {
  cliente: Cliente;
  cenario: Cenario;
  visao: "desenho" | "comparativo" | "tabela";
  temProposto: boolean;
  onAtividade: (id: string) => void;
  onComando: (id: IdComando) => void;
}) {
  const { t, idioma } = useI18n();
  const [aberta, setAberta] = useState(false);
  const [consulta, setConsulta] = useState("");
  const [ativo, setAtivo] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const listaId = useId();
  useFocoNoModal(caixa, aberta, campo);
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
        // Outro diálogo aberto (Modelos, Rascunho…) tem prioridade: não empilha uma segunda caixa.
        if (!aberta && document.querySelector("[role='dialog']")) return;
        e.preventDefault();
        setConsulta("");
        setAtivo(0);
        setAberta((v) => !v);
      }
    };
    const aoPedir = () => {
      if (document.querySelector("[role='dialog']")) return;
      setConsulta("");
      setAtivo(0);
      setAberta(true);
    };
    window.addEventListener("keydown", aoTeclar);
    window.addEventListener("opsbp:paleta", aoPedir);
    return () => {
      window.removeEventListener("keydown", aoTeclar);
      window.removeEventListener("opsbp:paleta", aoPedir);
    };
  }, [aberta]);
  const itens = useMemo(() => (aberta ? itensDeAtividade(cenario, cliente) : []), [aberta, cenario, cliente]);
  const atividades = useMemo(() => buscarAtividades(itens, consulta), [itens, consulta]);
  const comandos = useMemo(() => {
    void idioma;
    return filtrarComandos(comandosDisponiveis(visao, temProposto), consulta);
  }, [visao, temProposto, consulta, idioma]);
  const total = atividades.length + comandos.length;
  if (!aberta) return null;
  const escolher = (i: number) => {
    setAberta(false);
    if (i < atividades.length) onAtividade(atividades[i].id);
    else onComando(comandos[i - atividades.length].id);
  };
  const aoTeclarNoCampo = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); setAberta(false); }
    else if (e.key === "ArrowDown" && total) { e.preventDefault(); setAtivo((a) => (a + 1) % total); }
    else if (e.key === "ArrowUp" && total) { e.preventDefault(); setAtivo((a) => (a - 1 + total) % total); }
    else if (e.key === "Enter" && total) { e.preventDefault(); escolher(Math.min(ativo, total - 1)); }
  };
  const linha = (i: number, rotulo: string, detalhe: string | null, id: string) => (
    <li key={id} role="option" id={`${listaId}-${i}`} aria-selected={i === ativo} data-testid="paleta-item"
      onMouseMove={() => setAtivo(i)} onClick={() => escolher(i)}
      className={`flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm ${i === ativo ? "bg-blue-50 text-blue-900" : "text-gray-800"}`}>
      <span className="min-w-0 flex-1 truncate">{rotulo}</span>
      {detalhe && <span className={`shrink-0 text-xs ${i === ativo ? "text-blue-800" : "text-gray-600"}`}>{detalhe}</span>}
    </li>
  );
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-gray-950/40 p-4 pt-[12vh] max-sm:p-2 max-sm:pt-[8vh]" onPointerDown={(e) => e.target === e.currentTarget && setAberta(false)}>
      <div ref={caixa} role="dialog" aria-modal="true" aria-label={t("paleta.buscar")} data-testid="paleta" tabIndex={-1}
        className="w-full max-w-[520px] overflow-hidden rounded-xl border border-gray-300 bg-white shadow-2xl">
        <div className="flex items-center gap-2 border-b px-3 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-gray-600" aria-hidden />
          <input autoComplete="off" ref={campo} data-testid="paleta-campo" value={consulta} role="combobox" aria-expanded aria-controls={listaId}
            aria-activedescendant={total ? `${listaId}-${Math.min(ativo, total - 1)}` : undefined} aria-label={t("paleta.buscar")}
            onChange={(e) => { setConsulta(e.target.value); setAtivo(0); }} onKeyDown={aoTeclarNoCampo}
            placeholder={t("paleta.placeholder")} className={`min-w-0 flex-1 bg-transparent text-sm text-gray-900 placeholder:text-gray-600 ${foco} rounded-md`} />
          <kbd className="rounded-md border bg-white px-1.5 py-0.5 text-micro text-gray-700">Esc</kbd>
        </div>
        <ul id={listaId} role="listbox" aria-label={t("paleta.resultados")} className="max-h-[50vh] overflow-auto p-1.5">
          {atividades.length > 0 && <li role="presentation" className="px-3 pb-1 pt-2 text-micro font-bold tracking-wide text-gray-600">{t("paleta.irPara")}</li>}
          {atividades.map((a, i) => linha(i, a.nome, [a.cargo, a.mensal > 0 ? formatarBRL(a.mensal, "mês") : null].filter(Boolean).join(" · ") || null, a.id))}
          {comandos.length > 0 && <li role="presentation" className="px-3 pb-1 pt-2 text-micro font-bold tracking-wide text-gray-600">{t("paleta.acoes")}</li>}
          {comandos.map((c, j) => linha(atividades.length + j, c.rotulo, null, c.id))}
          {total === 0 && <li role="presentation" data-testid="paleta-vazia" className="px-3 py-6 text-center text-sm text-gray-600">{t("paleta.nada", { consulta })}</li>}
        </ul>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t bg-gray-50 px-3 py-2 text-micro text-gray-700">
          <span><kbd className="rounded-md border bg-white px-1">↑</kbd> <kbd className="rounded-md border bg-white px-1">↓</kbd> {t("paleta.navegar")}</span>
          <span><kbd className="rounded-md border bg-white px-1">Enter</kbd> {t("paleta.abrir")}</span>
          <span><kbd className="rounded-md border bg-white px-1">Esc</kbd> {t("paleta.fechar")}</span>
          {visao === "desenho" && <span><kbd className="rounded-md border bg-white px-1">C</kbd> {t("paleta.conectar")}</span>}
        </div>
      </div>
    </div>
  );
}
