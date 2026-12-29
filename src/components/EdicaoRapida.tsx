"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useReactFlow } from "reactflow";
import { custoEtapa, situacaoCusto } from "@/lib/custos";
import { taxaExibida } from "@/lib/edicaoRapida";
import { foco } from "@/lib/foco";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { localizarSituacao } from "@/lib/i18n/calculo";
import { useI18n } from "./IdiomaProvider";
import { MAXIMO } from "@/lib/limitesNumericos";
import { duracaoAnimacao } from "@/lib/movimento";
import { usePreferencias } from "@/lib/preferencias";
import { atribuirRaias } from "@/lib/raias";
import { useBlueprint } from "@/lib/store";
import type { Cliente, EtapaData } from "@/lib/tipos";
import CampoNumero from "./CampoNumero";
import { useDevolverFoco } from "./useDevolverFoco";
import VinculosAtividade from "./VinculosAtividade";

/** Folga (px) entre a caixa e a borda do desenho; embaixo soma a faixa de estado. */
const FOLGA = 12;
const FAIXA_ESTADO = 24;

/**
 * Edição da atividade ao lado do próprio card, com o painel lateral recolhido.
 * Mostra as mesmas linhas do painel e grava do mesmo jeito.
 */
export default function EdicaoRapida({ id, data, cliente }: { id: string; data: EtapaData; cliente: Cliente }) {
  const { t } = useI18n();
  const atualizarCenario = useBlueprint((s) => s.atualizarCenarioAberto);
  const editar = usePreferencias((s) => s.editar);
  const raiz = useRef<HTMLDivElement>(null);
  const rf = useReactFlow();
  const custo = custoEtapa({ id, position: { x: 0, y: 0 }, data }, cliente);
  const situacao = localizarSituacao(situacaoCusto(custo));
  const taxa = taxaExibida(data, cliente.cargos);
  // Ao fechar, o foco volta ao card editado.
  useDevolverFoco(() => document.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(id)}"]`));

  // Ao abrir e sempre que a caixa cresce (lista aberta), o desenho desliza para ela caber inteira na tela.
  useEffect(() => {
    const el = raiz.current;
    const quadro = el?.closest<HTMLElement>(".react-flow");
    if (!el || !quadro) return;
    (el.querySelector<HTMLInputElement>("input") ?? el).focus({ preventScroll: true });
    let espera = 0;
    let tentativas = 0;
    const encaixar = () => {
      const q = quadro.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const deslocar = (ini: number, fim: number, min: number, max: number) =>
        ini < min ? min - ini : fim > max ? Math.max(max - fim, min - ini) : 0;
      const dx = deslocar(r.left, r.right, q.left + FOLGA, q.right - FOLGA);
      const dy = deslocar(r.top, r.bottom, q.top + FOLGA, q.bottom - FAIXA_ESTADO - FOLGA);
      if ((!dx && !dy) || tentativas >= 5) return;
      tentativas += 1;
      const v = rf.getViewport();
      rf.setViewport({ x: v.x + dx, y: v.y + dy, zoom: v.zoom }, { duration: duracaoAnimacao(150) });
      // O painel lateral recolhe ao mesmo tempo e pode mover o desenho: confere de novo.
      espera = window.setTimeout(encaixar, 260);
    };
    const agendar = () => {
      window.clearTimeout(espera);
      tentativas = 0;
      espera = window.setTimeout(encaixar, 60);
    };
    const observador = new ResizeObserver(agendar);
    observador.observe(el);
    return () => {
      observador.disconnect();
      window.clearTimeout(espera);
    };
  }, [rf]);

  const alterar = (parcial: Partial<EtapaData>) =>
    atualizarCenario((c) =>
      atribuirRaias({
        ...c,
        nodes: c.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...parcial } } : n)),
      }),
    );

  return (
    <div
      ref={raiz}
      role="dialog"
      aria-label={`${t("painel.edicaoRapida")}: ${data.label}`}
      data-testid="edicao-rapida"
      tabIndex={-1}
      className="nowheel nodrag nopan max-h-[calc(100dvh-10rem)] w-[21rem] overflow-y-auto rounded-lg border bg-white p-3 text-sm shadow-lg outline-none"
      // Eventos do portal não devem selecionar o card nem armar seu duplo clique.
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" || (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT")) editar(null);
      }}
    >
      <div className="mb-2 flex items-start gap-2">
        <h2 className="min-w-0 flex-1 break-words font-semibold text-gray-900">{data.label}</h2>
        <button type="button" onClick={() => editar(null)} aria-label={t("edicao.fechar")} title={t("edicao.fecharEsc")} className={`-mr-1 -mt-0.5 rounded-md p-1 text-gray-600 hover:bg-gray-100 ${foco}`}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="mb-2 grid grid-cols-2 gap-2">
        <label>
          <span className="mb-0.5 block text-xs text-gray-700">{data.modo === "automatica" ? t("painel.tempoPessoa") : t("painel.tempoMin")}</span>
          <CampoNumero maximo={MAXIMO.tempoMinutos} ariaLabel={t("painel.tempoMin")} permiteVazio valor={data.modo === "automatica" ? data.tempoMinutos : data.tempoMinutos || null} onChange={(n) => alterar({ tempoMinutos: n ?? 0 })} />
        </label>
        <label>
          <span className="mb-0.5 block text-xs text-gray-700">{t("painel.vezesMes")}</span>
          <CampoNumero maximo={MAXIMO.vezesPorMes} ariaLabel={t("painel.vezesMes")} permiteVazio valor={data.frequenciaMensal || null} onChange={(n) => alterar({ frequenciaMensal: n ?? 0 })} />
        </label>
      </div>

      <VinculosAtividade d={data} cliente={cliente} alterar={alterar} />

      <div className="mt-3 flex items-end justify-between gap-2 border-t border-gray-200 pt-2 tabular-nums">
        <div className="min-w-0">
          <span data-testid="custo-edicao" data-situacao={situacao.estado} className="block">
            {situacao.estado === "completo"
              ? <span className="text-base font-semibold text-gray-900">{formatarBRL(custo.mensal, "mês")}</span>
              : <span className="text-xs text-amber-800">{t("edicao.custoIncompleto")}: {situacao.texto}</span>}
          </span>
          <span className="block text-xs text-gray-600" title={taxa.origem === "manual" ? t("edicao.valorProprio") : t("edicao.vemDoCargo")}>
            <output aria-label={t("edicao.porHora")} data-testid="taxa-edicao" data-origem={taxa.origem}>{taxa.valor === null ? "—" : formatarBRL(taxa.valor)}</output>/h
          </span>
        </div>
        <button type="button" onClick={() => editar(null)} className={`rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 ${foco}`}>
          {t("edicao.concluir")}
        </button>
      </div>
    </div>
  );
}
