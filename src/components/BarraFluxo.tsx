"use client";

import { useMemo } from "react";
import { sugestoesAutomacao } from "@/lib/sugestoes";
import { foco } from "@/lib/foco";
import { Lightbulb, PanelRight, Plus, Table2 } from "lucide-react";
import { nomeExibicaoFluxo } from "@/lib/nomeExibicaoFluxo";
import { limparNomeExemplo } from "@/lib/migracao";
import SeloExemplo from "./SeloExemplo";
import { usePreferencias } from "@/lib/preferencias";
import { useBlueprint } from "@/lib/store";
import type { Cliente, Fluxo } from "@/lib/tipos";
import BotaoIA from "./BotaoIA";
import CompartilharFluxo from "./CompartilharFluxo";

/**
 * Controles do fluxo na barra superior: cenário, tabela, relatório, painel e sugestões.
 */
export default function BarraFluxo({ cliente, fluxo, abrirAnalise }: { cliente: Cliente; fluxo: Fluxo; abrirAnalise: () => void }) {
  const origemFluxos = useBlueprint((s) => s.origemFluxos);
  const nomeCenario = useBlueprint((s) => s.cenario);
  const visao = useBlueprint((s) => s.visao);
  const selecionar = useBlueprint((s) => s.selecionar);
  const painel = usePreferencias((s) => s.painel);
  const alternar = usePreferencias((s) => s.alternar);
  const definirLayout = usePreferencias((s) => s.definir);
  const disponiveis = useMemo(() => sugestoesAutomacao(fluxo, cliente).sugestoes
    .filter((sugestao) => sugestao.estado === "disponivel").length, [fluxo, cliente]);
  const temProposto = fluxo.proposto !== null;
  const aberto = temProposto ? nomeCenario : "atual";
  // Trocar de cenário mantém a visão tabela; saindo do comparativo volta ao desenho.
  const visaoCenario = visao === "tabela" ? "tabela" : "desenho";

  // UX-30: abre o diálogo (onde está o custo + sugestões opcionais); ele cria o Proposto e abre o cenário.
  const criar = () => usePreferencias.getState().abrirCriarProposto(true);
  const botao = (ativo: boolean) =>
    `px-2.5 xl:max-2xl:px-1.5 py-1 rounded-md text-sm whitespace-nowrap max-sm:min-h-[44px] max-sm:min-w-[44px] max-sm:px-1.5 ${foco} ${ativo ? "bg-white shadow-sm text-blue-700 font-semibold ring-1 ring-gray-200" : "text-gray-600 hover:bg-white/60 hover:text-gray-900"}`;
  const icone = (ativo: boolean) =>
    `flex items-center gap-1.5 rounded-md px-2 xl:max-2xl:px-1.5 py-1 text-sm whitespace-nowrap ${foco} ${ativo ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200" : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"}`;

  return (
    <div className="flex min-w-[18rem] flex-1 items-center gap-2 sm:max-xl:flex-wrap xl:max-2xl:gap-1 max-sm:min-w-0 max-sm:justify-end max-sm:gap-1" data-testid="barra-fluxo">
      {/* A7: o nome usa a largura disponível (encolhe só quando falta espaço); title = nome completo. */}
      {origemFluxos.map((id, i) => { const pai = cliente.fluxos.find((f) => f.id === id); return pai ? <span key={`${id}-${i}`} className="flex min-w-0 items-center gap-2 text-sm"><button className="truncate text-blue-700 hover:underline" onClick={() => selecionar({ fluxoId: id, origemFluxos: origemFluxos.slice(0, i), etapaSelecionadaId: null })}>{nomeExibicaoFluxo(limparNomeExemplo(pai.nome))}</button><span>›</span></span> : null; })}
      {/* No celular com Proposto o nome não cabe aqui: aparece na faixa de estado, embaixo do desenho. */}
      <span className={`min-w-0 shrink truncate text-sm font-medium text-gray-800 sm:max-xl:min-w-[6rem] ${temProposto ? "max-sm:hidden" : "max-sm:flex-1"}`} title={fluxo.nome}>
        {nomeExibicaoFluxo(limparNomeExemplo(fluxo.nome))}
      </span>
      {(fluxo.exemplo || cliente.exemplo) && <span className={temProposto ? "contents max-sm:hidden" : "contents"}><SeloExemplo /></span>}
      <div role="group" aria-label="Cenário e comparação" className={`flex shrink-0 rounded-lg border bg-gray-100 p-0.5 ${temProposto ? "" : "max-sm:hidden"}`}>
        <button
          aria-pressed={visao !== "comparativo" && aberto === "atual"}
          className={botao(visao !== "comparativo" && aberto === "atual")}
          onClick={() => selecionar({ cenario: "atual", visao: visaoCenario, etapaSelecionadaId: null })}
        >
          Atual
        </button>
        {temProposto && (
          <button
            aria-pressed={visao !== "comparativo" && aberto === "proposto"}
            className={botao(visao !== "comparativo" && aberto === "proposto")}
            onClick={() => selecionar({ cenario: "proposto", visao: visaoCenario, etapaSelecionadaId: null })}
          >
            Proposto
          </button>
        )}
        {temProposto && (
          <button
            aria-pressed={visao === "comparativo"}
            className={botao(visao === "comparativo")}
            onClick={() => selecionar({ visao: "comparativo" })}
          >
            {/* Celular: "A × P" visível; o nome acessível continua "Atual × Proposto". */}
            <span aria-hidden="true" className="sm:hidden">A × P</span>
            <span className="max-sm:sr-only">Atual × Proposto</span>
          </button>
        )}
      </div>
      {!temProposto && (
        <button
          onClick={criar}
          className={`flex shrink-0 items-center gap-1 rounded-md border border-blue-200 bg-white px-2.5 py-1 text-sm max-sm:hidden font-medium text-blue-700 hover:bg-blue-50 ${foco}`}
          title="Cria uma cópia do Atual para editar o cenário Proposto"
        >
          <Plus size={14} aria-hidden="true" /> Criar proposto
        </button>
      )}
      {disponiveis > 0 && (
        <button type="button" aria-label={`Sugestões (${disponiveis})`} title="Abrir análise e sugestões"
          onClick={() => {
            selecionar({ etapaSelecionadaId: null, ...(visao === "comparativo" ? { visao: "desenho" } : {}) });
            definirLayout({ painel: true });
            abrirAnalise();
          }}
          className={`relative flex h-8 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md bg-blue-50 px-2.5 text-sm font-medium text-blue-800 hover:bg-blue-100 max-sm:h-11 max-sm:w-11 max-sm:px-0 max-[389px]:hidden ${foco}`}
        >
          <Lightbulb size={15} aria-hidden="true" />
          <span className="max-sm:hidden"><span className="sm:max-2xl:sr-only">Sugestões </span>({disponiveis})</span>
          <span aria-hidden="true" className="absolute right-0 top-0 sm:hidden rounded-md bg-blue-50 px-0.5 text-xs font-semibold tabular-nums">{disponiveis}</span>
        </button>
      )}
      <BotaoIA />
      {/* No celular estes controles ficam no menu "Mais ações" (MenuCelular). */}
      <div className="ml-auto flex shrink-0 items-center gap-1 max-sm:hidden">
        <button
          aria-pressed={visao === "tabela"}
          onClick={() => selecionar({ visao: visao === "tabela" ? "desenho" : "tabela" })}
          title={visao === "tabela" ? "Voltar ao desenho (a seleção é mantida)" : "Ver as atividades em tabela, com filtros e ordenação"}
          className={icone(visao === "tabela")}
        >
          {/* Abaixo de 2xl só o ícone (o nome acessível continua), para a barra não sobrepor o salvamento. */}
          <Table2 size={15} aria-hidden="true" /> <span className="sm:max-2xl:sr-only">Tabela</span>
        </button>
        <CompartilharFluxo cliente={cliente} fluxo={fluxo} classeBotao={icone(false)} />
        <button
          aria-pressed={painel}
          aria-label={painel ? "Ocultar painel do fluxo" : "Mostrar painel do fluxo"}
          title={`${painel ? "Ocultar" : "Mostrar"} painel do fluxo: totais, ranking e análise (atalho: ])`}
          onClick={() => alternar("painel")}
          className={icone(painel)}
        >
          <PanelRight size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
