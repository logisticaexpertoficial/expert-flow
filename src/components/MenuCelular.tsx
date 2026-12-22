"use client";

import { foco } from "@/lib/foco";
import { useEffect, useRef, useState } from "react";
import { Lightbulb, MoreHorizontal, PanelRight, Plus, Search, Sparkles, Table2, Trash2 } from "lucide-react";
import { useIA } from "@/lib/ia/estado";
import { removerProposto } from "@/lib/operacoes";
import { usePreferencias } from "@/lib/preferencias";
import { CADASTROS, contagemCadastro, type Cadastro, type EstadoSalvamento, useBlueprint } from "@/lib/store";
import type { Cliente, Fluxo } from "@/lib/tipos";
import { ICONE_CADASTRO } from "./AtalhosCadastro";
import { abrirIA } from "./BotaoIA";
import { avisarExclusao } from "./AvisoDesfazer";
import CompartilharFluxo from "./CompartilharFluxo";
import { useDialogo } from "./Dialogo";

const item = `flex min-h-[44px] w-full items-center gap-2.5 rounded-md px-3 text-left text-sm text-gray-700 hover:bg-gray-100 ${foco}`;

/**
 * v0.7.0 — Celular: o header cabe em 1 linha (☰ · fluxo · cenário · ⋯). Tudo o que no computador fica
 * no topo (Gente/Recursos/Sistemas, Tabela, Entregar, Painel, Proposto e "Salvo") mora neste menu.
 */
export default function MenuCelular({
  cliente,
  fluxo,
  salvamento,
  textoSalvamento,
  abrirAnalise,
}: {
  cliente: Cliente;
  fluxo: Fluxo | null;
  salvamento: EstadoSalvamento;
  textoSalvamento: string;
  /** Abre o painel na análise, com as sugestões. */
  abrirAnalise: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const { confirmar } = useDialogo();
  const cadastro = useBlueprint((s) => s.cadastro);
  const visao = useBlueprint((s) => s.visao);
  const selecionar = useBlueprint((s) => s.selecionar);
  const atualizarFluxo = useBlueprint((s) => s.atualizarFluxo);
  const painel = usePreferencias((s) => s.painel);
  const definirLayout = usePreferencias((s) => s.definir);
  const iaConectada = useIA((s) => s.conectada);
  const problema = salvamento === "erro" || salvamento === "outra-aba";

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      // Diálogos (confirmação) abrem por cima do menu: tocar neles não fecha o menu por baixo.
      const alvo = e.target as Element | null;
      if (caixa.current?.contains(alvo) || alvo?.closest?.("[role=dialog]")) return;
      setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto]);

  const fazer = (f: () => void) => () => {
    f();
    setAberto(false);
  };
  const abrirCadastro = (c: Cadastro) => {
    selecionar({ cadastro: cadastro === c ? null : c });
    definirLayout({ nav: false });
  };
  const visaoCenario = visao === "tabela" ? "tabela" : "desenho";

  return (
    <div ref={caixa} className="relative shrink-0 sm:hidden" data-testid="menu-celular">
      <button
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-label="Mais ações"
        title="Cadastros, tabela, entregar, painel e proposto"
        className={`relative flex h-11 w-11 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 ${foco} ${aberto ? "bg-blue-50 text-blue-700" : ""}`}
      >
        <MoreHorizontal size={20} aria-hidden="true" />
        {/* Salvamento num ponto: verde = salvo; vermelho = problema (o aviso por extenso fica no topo). */}
        <span aria-hidden="true" className={`absolute right-2 top-2 h-1.5 w-1.5 rounded-full ${problema ? "bg-red-500" : "bg-economia"}`} />
      </button>
      {aberto && (
        <div
          role="menu"
          aria-label="Mais ações"
          className="absolute right-0 top-full z-50 mt-1 max-h-[calc(100vh-4rem)] w-[min(20rem,calc(100vw-1rem))] overflow-y-auto rounded-lg border bg-white p-1.5 shadow-lg"
        >
          <div className="grid grid-cols-3 gap-1 border-b pb-1.5">
            {CADASTROS.map((c) => {
              const Icone = ICONE_CADASTRO[c.id];
              const n = contagemCadastro(cliente, c.id);
              const ativo = cadastro === c.id;
              return (
                <button
                  key={c.id}
                  role="menuitem"
                  data-abre-cadastro
                  data-testid={`menu-${c.id}`}
                  onClick={fazer(() => abrirCadastro(c.id))}
                  aria-current={ativo ? "true" : undefined}
                  aria-label={`${c.label} (${n} ${c.unidade[n === 1 ? 0 : 1]})`}
                  className={`flex min-h-[44px] flex-col items-center justify-center rounded-md text-xs ${foco} ${ativo ? "bg-blue-50 text-blue-700" : "text-gray-700 hover:bg-gray-100"}`}
                >
                  <span className="flex items-center gap-1">
                    <Icone size={15} aria-hidden="true" className={ativo ? "text-blue-600" : "text-gray-500"} />
                    <span className="tabular-nums">{n}</span>
                  </span>
                  {c.label}
                </button>
              );
            })}
          </div>
          {fluxo && (
            <div className="space-y-0.5 py-1.5">
              <button
                role="menuitem"
                data-testid="menu-buscar"
                onClick={fazer(() => window.dispatchEvent(new CustomEvent("opsbp:paleta")))}
                className={item}
              >
                <Search size={16} aria-hidden="true" className="text-gray-500" />
                Buscar atividade ou comando
              </button>
              <button role="menuitem" data-testid="menu-ia" onClick={fazer(abrirIA)} className={item}>
                <Sparkles size={16} aria-hidden="true" className="text-violet-700" />
                {iaConectada ? "Organizar texto com IA" : "Conectar IA / API"}
                {iaConectada && <span aria-hidden="true" className="ml-auto h-2 w-2 rounded-full bg-economia" />}
              </button>
              {/* Em telas de 360 px o botão de Sugestões não cabe no topo. */}
              <button
                role="menuitem"
                data-testid="menu-sugestoes"
                onClick={fazer(() => {
                  selecionar({ etapaSelecionadaId: null, ...(visao === "comparativo" ? { visao: "desenho" } : {}) });
                  definirLayout({ painel: true });
                  abrirAnalise();
                })}
                className={`${item} min-[390px]:hidden`}
              >
                <Lightbulb size={16} aria-hidden="true" className="text-gray-500" />
                Análise e sugestões
              </button>
              <button
                role="menuitem"
                onClick={fazer(() => selecionar({ visao: visao === "tabela" ? "desenho" : "tabela" }))}
                className={item}
              >
                <Table2 size={16} aria-hidden="true" className="text-gray-500" />
                {visao === "tabela" ? "Voltar ao desenho" : "Tabela"}
              </button>
              <button
                role="menuitem"
                onClick={fazer(() => definirLayout({ painel: !painel }))}
                className={item}
              >
                <PanelRight size={16} aria-hidden="true" className="text-gray-500" />
                {painel ? "Ocultar painel do fluxo" : "Painel do fluxo"}
              </button>
              <CompartilharFluxo cliente={cliente} fluxo={fluxo} classeBotao={item} />
              {fluxo.proposto ? (
                <button
                  role="menuitem"
                  onClick={async () => {
                    if (!(await confirmar(`Excluir o cenário Proposto de "${fluxo.nome}"? O Atual não é alterado.\n\nVocê pode desfazer logo em seguida.`))) return;
                    atualizarFluxo(cliente.id, fluxo.id, removerProposto);
                    selecionar({ cenario: "atual", visao: visaoCenario, etapaSelecionadaId: null });
                    avisarExclusao("Cenário Proposto excluído");
                    setAberto(false);
                  }}
                  className={`${item} text-red-700 hover:bg-red-50`}
                >
                  <Trash2 size={16} aria-hidden="true" /> Excluir proposto
                </button>
              ) : (
                <button
                  role="menuitem"
                  onClick={fazer(() => usePreferencias.getState().abrirCriarProposto(true))}
                  className={`${item} text-blue-700`}
                >
                  <Plus size={16} aria-hidden="true" /> Criar proposto
                </button>
              )}
            </div>
          )}
          <p role="status" className={`border-t px-3 pt-1.5 text-xs ${problema ? "font-semibold text-red-600" : "text-gray-500"}`}>
            {!problema && <span aria-hidden="true" className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-economia" />}
            {textoSalvamento}
          </p>
        </div>
      )}
    </div>
  );
}
