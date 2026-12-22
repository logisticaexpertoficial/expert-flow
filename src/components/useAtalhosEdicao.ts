"use client";

import { useEffect } from "react";
import { acaoDeEdicao, colar, copiarSelecao, duplicarSelecao, guardarAreaTransferencia, lerAreaTransferencia } from "@/lib/copiarColar";
import { ehCampoDeTexto } from "@/lib/historico";
import { useBlueprint, type OpcoesGravacao } from "@/lib/store";
import type { Cenario } from "@/lib/tipos";

type AtalhosConexao = {
  conectando: boolean;
  alternarConexao: () => void;
  cancelarConexao: () => void;
};

/** F5: Ctrl/Cmd + C, V e D no desenho. Colar e duplicar são UM passo de desfazer (uma só gravação). */
export function useAtalhosEdicao(
  clienteId: string | null,
  atualizarCenario: (fn: (c: Cenario) => Cenario, op?: OpcoesGravacao) => void,
  { conectando, alternarConexao, cancelarConexao }: AtalhosConexao,
) {
  useEffect(() => {
    if (!clienteId) return;
    const temDialogo = () => !!document.querySelector("[role='dialog'], [role='alertdialog']");
    const aoCancelar = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !conectando || temDialogo()) return;
      e.preventDefault();
      e.stopPropagation();
      cancelarConexao();
    };
    const aoTeclar = (e: KeyboardEvent) => {
      const alvo = e.target as Element | null;
      if (e.defaultPrevented || temDialogo()) return;
      const atual = useBlueprint.getState();
      if (atual.visao !== "desenho") return;
      if (e.key.toLowerCase() === "c" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.repeat || e.isComposing || ehCampoDeTexto(alvo) || alvo?.closest?.("input")) return;
        e.preventDefault();
        alternarConexao();
        return;
      }
      const noDesenho = alvo === document.body || (alvo instanceof HTMLElement && !!alvo.closest(".react-flow, .area-desenho") && !alvo.closest("button, a"));
      if (!noDesenho) return;
      const acao = acaoDeEdicao({ key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, altKey: e.altKey, emCampoDeTexto: ehCampoDeTexto(alvo) });
      if (!acao) return;
      if (conectando && acao !== "copiar") {
        e.preventDefault();
        return;
      }
      // Com texto selecionado na página, Ctrl+C continua sendo o copiar normal do navegador.
      if (acao === "copiar" && window.getSelection()?.toString()) return;
      const fl = atual.dados?.clientes.find((c) => c.id === atual.clienteId)?.fluxos.find((f) => f.id === atual.fluxoId);
      const cen = fl && (atual.cenario === "proposto" && fl.proposto ? fl.proposto : fl?.atual);
      if (!cen) return;
      if (acao === "copiar") {
        const a = copiarSelecao(cen, clienteId);
        if (!a) return;
        e.preventDefault();
        guardarAreaTransferencia(a);
      } else if (acao === "colar") {
        const a = lerAreaTransferencia();
        if (!a) return;
        e.preventDefault();
        const r = colar(cen, a, clienteId);
        guardarAreaTransferencia(r.area);
        atualizarCenario(() => r.cenario, { passoIndependente: true });
      } else {
        const r = duplicarSelecao(cen, clienteId);
        if (!r) return;
        e.preventDefault();
        atualizarCenario(() => r.cenario, { passoIndependente: true });
      }
    };
    window.addEventListener("keydown", aoCancelar, true);
    window.addEventListener("keydown", aoTeclar);
    return () => {
      window.removeEventListener("keydown", aoCancelar, true);
      window.removeEventListener("keydown", aoTeclar);
    };
  }, [clienteId, atualizarCenario, conectando, alternarConexao, cancelarConexao]);
}
