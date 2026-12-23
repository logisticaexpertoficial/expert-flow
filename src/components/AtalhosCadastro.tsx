"use client";

import { foco } from "@/lib/foco";
import { Wrench, Monitor, Users } from "lucide-react";
import { usePreferencias } from "@/lib/preferencias";
import { CADASTROS, contagemCadastro, type Cadastro, useBlueprint } from "@/lib/store";
import type { Cliente } from "@/lib/tipos";

export const ICONE_CADASTRO: Record<Cadastro, typeof Monitor> = { gente: Users, recursos: Wrench, sistemas: Monitor };


/**
 * Contexto do cliente na barra superior: Gente, Recursos e Sistemas sempre a um clique, com a navegação
 * aberta ou fechada. Alterna o mesmo painel lateral da navegação (um só padrão de cadastro).
 */
export default function AtalhosCadastro({ cliente }: { cliente: Cliente }) {
  const cadastro = useBlueprint((s) => s.cadastro);
  const selecionar = useBlueprint((s) => s.selecionar);
  const definirLayout = usePreferencias((s) => s.definir);
  // Com a navegação aberta os mesmos atalhos aparecem nela com nome: no topo ficam só ícone + número
  // (até 1536 px), para a barra do fluxo e o "Salvo" não se sobreporem.
  const navAberta = usePreferencias((s) => s.nav);
  const contagem = (c: Cadastro) => contagemCadastro(cliente, c);
  const unidade = (c: Cadastro, n: number) => CADASTROS.find((x) => x.id === c)!.unidade[n === 1 ? 0 : 1];

  const alternar = (c: Cadastro) => {
    const abrir = cadastro !== c;
    selecionar({ cadastro: abrir ? c : null });
    // No celular a navegação é sobreposta: sai da frente para o painel ocupar a tela.
    if (abrir && window.matchMedia("(max-width: 639px)").matches) definirLayout({ nav: false });
  };

  return (
    <div role="group" aria-label={`Cadastros de ${cliente.nome}`} data-contexto-cliente className="flex shrink-0 items-center gap-0.5">
      {CADASTROS.map((c) => {
        const Icone = ICONE_CADASTRO[c.id];
        const ativo = cadastro === c.id;
        const n = contagem(c.id);
        return (
          <button
            key={c.id}
            data-abre-cadastro
            data-testid={`topo-${c.id}`}
            onClick={() => alternar(c.id)}
            aria-pressed={ativo}
            aria-label={`${c.label} (${n} ${unidade(c.id, n)})`}
            title={`${ativo ? "Fechar" : "Abrir"} ${c.label} ao lado do fluxo · ${n} ${unidade(c.id, n)}`}
            className={`flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs whitespace-nowrap ${foco} ${ativo ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200" : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"}`}
          >
            <Icone size={14} aria-hidden="true" className={ativo ? "text-blue-600" : "text-gray-500"} />
            <span className={navAberta ? "max-2xl:hidden" : "max-[1360px]:hidden"}>{c.label}</span>
            <span aria-hidden="true" className={`tabular-nums ${ativo ? "text-blue-600" : "text-gray-500"}`}>{n}</span>
          </button>
        );
      })}
    </div>
  );
}
