"use client";

import { Maximize, ZoomIn, ZoomOut } from "lucide-react";
import { useMemo, useState } from "react";
import ReactFlow, { Background, Controls, useReactFlow, useStore } from "reactflow";
import "reactflow/dist/style.css";
import { criarCacheCustosCanvas } from "@/lib/custosCanvas";
import { situacaoCusto } from "@/lib/custos";
import { ehAtividade, tipoDoNo, nomeadorDeConexoes } from "@/lib/elementos";
import { rollupFases } from "@/lib/fases";
import { formatarDuracao, formatarNumero } from "@/lib/formato";
import { nomeCalculado } from "@/lib/i18n/calculo";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { passagensPorAresta } from "@/lib/handoffs";
import { ZOOM_MINIMO } from "@/lib/lod";
import { INFO_TIPO_ATIVIDADE, tipoAtividadeEfetivo } from "@/lib/tipoAtividade";
import type { Cliente, Fluxo, NomeCenario } from "@/lib/tipos";
import { arestaVisual } from "./ArestaVisual";
import { ContextoCanvas, useTetoTitulo, type ValorCanvas } from "./ContextoCanvas";
import { useI18n } from "./IdiomaProvider";
import { edgeTypes, nodeTypes } from "./nosCanvas";
import SugestoesAutomacao from "./SugestoesAutomacao";

const ENQUADRAMENTO = { padding: 0.15, maxZoom: 1 };

/** Botões próprios: os padrão do React Flow têm dica e nome acessível em inglês. */
function ControlesPrevia() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const noMaximo = useStore((s) => s.transform[2] >= s.maxZoom);
  const noMinimo = useStore((s) => s.transform[2] <= s.minZoom);
  const { t } = useI18n();
  const classe = "react-flow__controls-button disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <Controls showZoom={false} showFitView={false} showInteractive={false} aria-label={t("previaFluxo.navegacao")}>
      <button type="button" className={classe} title={t("controles.ampliar")} aria-label={t("controles.ampliar")} disabled={noMaximo} onClick={() => zoomIn()}>
        <ZoomIn size={14} aria-hidden="true" />
      </button>
      <button type="button" className={classe} title={t("controles.reduzir")} aria-label={t("controles.reduzir")} disabled={noMinimo} onClick={() => zoomOut()}>
        <ZoomOut size={14} aria-hidden="true" />
      </button>
      <button type="button" className={classe} title={t("controles.enquadrar")} aria-label={t("controles.enquadrar")} onClick={() => fitView(ENQUADRAMENTO)}>
        <Maximize size={14} aria-hidden="true" />
      </button>
    </Controls>
  );
}

export default function PreviaFluxo({ cliente, fluxo, nomeCenario, abrirFluxo, criarCopia }: {
  cliente: Cliente;
  fluxo: Fluxo;
  nomeCenario: NomeCenario;
  abrirFluxo: (id: string) => void;
  criarCopia: () => void;
}) {
  const { t, idioma } = useI18n();
  const [atividadeId, setAtividadeId] = useState<string | null>(null);
  const [aba, setAba] = useState<"atividade" | "sugestoes">("sugestoes");
  const cenario = nomeCenario === "proposto" ? fluxo.proposto ?? fluxo.atual : fluxo.atual;
  const tetoTitulo = useTetoTitulo(cenario);
  const contexto = useMemo<ValorCanvas>(() => ({
    tetoTitulo,
    previa: { cliente, cenario, nomeCenario, abrirFluxo },
    custos: criarCacheCustosCanvas(cliente)(cenario),
    rollupRaias: rollupFases(cenario, cliente),
    classes: new Map(),
    deltaEtapas: new Map(),
    deltaRaias: new Map(),
    lenteCargoId: null,
  }), [cliente, cenario, nomeCenario, abrirFluxo, tetoTitulo]);
  const arestas = useMemo(() => {
    void idioma; // Os nomes das ligações saem no idioma ativo.
    const passagens = passagensPorAresta(cenario, cliente.cargos);
    const nomear = nomeadorDeConexoes(cenario.nodes);
    return cenario.edges.map((e) => ({ ...arestaVisual(e, null, passagens.get(e.id)), selected: false, focusable: false, ariaLabel: nomear(e) }));
  }, [cenario, cliente.cargos, idioma]);
  const nos = useMemo(() => cenario.nodes.map((n) => ({
    ...n,
    type: tipoDoNo(n),
    draggable: false,
    connectable: false,
    selectable: false,
    focusable: ehAtividade(n),
    ariaLabel: n.data.label,
    selected: n.id === atividadeId,
    zIndex: tipoDoNo(n) === "raia" ? -1 : 2,
  })), [cenario, atividadeId]);
  const atividade = cenario.nodes.find((n) => n.id === atividadeId && ehAtividade(n));
  const custo = atividade && contexto.custos.get(atividade.id);
  const inspecionar = (id: string) => {
    if (!cenario.nodes.some((n) => n.id === id && ehAtividade(n))) return;
    setAtividadeId(id);
    setAba("atividade");
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col sm:flex-row" data-testid="previa-fluxo">
      <div className="relative min-h-0 flex-1 bg-gray-50 [&_.react-flow__handle]:!invisible [&_.react-flow__node-etapa]:cursor-pointer">
        <ContextoCanvas.Provider value={contexto}>
          <ReactFlow
            nodes={nos}
            edges={arestas}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            edgesUpdatable={false}
            connectOnClick={false}
            deleteKeyCode={null}
            selectionKeyCode={null}
            multiSelectionKeyCode={null}
            zoomOnDoubleClick={false}
            disableKeyboardA11y
            minZoom={ZOOM_MINIMO}
            fitView
            fitViewOptions={ENQUADRAMENTO}
            onNodeClick={(_, node) => inspecionar(node.id)}
            onKeyDown={(e) => {
              const id = (e.target as HTMLElement).closest(".react-flow__node")?.getAttribute("data-id");
              if (id && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                inspecionar(id);
              }
            }}
          >
            <Background />
            <ControlesPrevia />
          </ReactFlow>
        </ContextoCanvas.Provider>
      </div>
      <aside className="flex h-2/5 min-h-0 flex-col border-t bg-white sm:h-auto sm:w-72 sm:border-l sm:border-t-0" aria-label={t("previaFluxo.painel")}>
        <div className="flex shrink-0 gap-4 border-b px-4 py-3 text-sm">
          <button type="button" onClick={() => setAba("atividade")} aria-pressed={aba === "atividade"} className="aria-pressed:font-semibold aria-pressed:text-blue-700">{t("tabela.atividade")}</button>
          <button type="button" onClick={() => setAba("sugestoes")} aria-pressed={aba === "sugestoes"} className="aria-pressed:font-semibold aria-pressed:text-blue-700">{t("barra.sugestoes")}</button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-4">
          {aba === "sugestoes" ? <SugestoesAutomacao fluxo={fluxo} cliente={cliente} criarCopia={criarCopia} /> : (
            <section aria-label={t("previaFluxo.somenteLeituraAria")} className="space-y-3 text-sm">
              {atividade && custo ? <>
                <p className="text-xs text-gray-500">{t("previaFluxo.somenteLeitura")}</p>
                <h3 className="font-semibold">{nomeCalculado(custo.nome, idioma)}</h3>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 [&_dt]:text-gray-500">
                  <dt>{t("tabela.tipo")}</dt><dd>{INFO_TIPO_ATIVIDADE[tipoAtividadeEfetivo(atividade.data).tipo].rotulo}</dd>
                  <dt>{t("card.cargo")}</dt><dd>{custo.cargoNome ?? "—"}</dd>
                  <dt>{t("cadastro.sistemas")}</dt><dd>{custo.sistemas.map((s) => s.nome).join(", ") || "—"}</dd>
                  <dt>{t("cadastro.equipamentos")}</dt><dd>{cliente.recursos.filter((r) => atividade.data.recursoIds?.includes(r.id)).map((r) => r.nome).join(", ") || "—"}</dd>
                  <dt>{t("previaFluxo.tempo")}</dt><dd>{custo.tempoMinutos ? formatarDuracao(custo.tempoMinutos) : "—"}</dd>
                  <dt>{t("consolidado.frequencia")}</dt><dd>{custo.frequenciaMensal ? `${formatarNumero(custo.frequenciaMensal)}${t("unidade.porMes")}` : "—"}</dd>
                  <dt>{t("custo.card.rotulo")}</dt><dd>{situacaoCusto(custo).estado === "completo" ? formatarBRL(custo.mensal, "mês") : t("previaFluxo.pendentes")}</dd>
                </dl>
              </> : <p>{t("previaFluxo.selecione")}</p>}
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}
