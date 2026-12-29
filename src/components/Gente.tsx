"use client";

import { MAX_NOME } from "@/lib/limitesEntrada";
import { focoComRecuo as foco } from "@/lib/foco";
import { cargoPendenteAtivo } from "@/lib/rascunho";
import { useDialogo } from "./Dialogo";

import { Plus, Trash2, Users } from "lucide-react";
import { plural, formatarBRL, formatarNumero } from "@/lib/formato";
import { novoId } from "@/lib/id";
import { removerCargo } from "@/lib/operacoes";
import { useBlueprint, useClienteAtual } from "@/lib/store";
import { usoDosCargos } from "@/lib/gente";
import type { Cargo } from "@/lib/tipos";
import CalculadoraCustoHora from "./CalculadoraCustoHora";
import { MAXIMO } from "@/lib/limitesNumericos";
import CampoNumero from "./CampoNumero";

const primario = `inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white shadow hover:bg-blue-700 ${foco}`;

/** Cadastro "Gente" (até a v0.5.4, "Times"): cargos, headcount e custo/hora usados nas atividades. */
export default function Gente() {
  const { confirmar } = useDialogo();
  const cliente = useClienteAtual();
  const atualizarCliente = useBlueprint((s) => s.atualizarCliente);
  if (!cliente) return null;

  const usos = usoDosCargos(cliente);
  const pessoas = cliente.cargos.reduce((t, c) => t + (c.pessoas ?? 0), 0);
  const adicionar = () =>
    atualizarCliente(cliente.id, (c) => ({
      ...c,
      cargos: [...c.cargos, { id: novoId("cargo-"), nome: `Cargo ${c.cargos.length + 1}`, custoHora: 0 }],
    }));
  const alterar = (id: string, parcial: Partial<Cargo>) =>
    atualizarCliente(cliente.id, (c) => ({
      ...c,
      cargos: c.cargos.map((cargo) => cargo.id === id ? { ...cargo, ...parcial } : cargo),
    }));
  const remover = async (cargo: Cargo) => {
    const total = usos.get(cargo.id)!.total;
    const aviso = total
      ? `\n\n${plural(total, "atividade vinculada", "atividades vinculadas")} a este cargo. Após a exclusão, o custo de ${formatarBRL(cargo.custoHora, "h")} será mantido manualmente.`
      : "";
    if (await confirmar(`Excluir o cargo "${cargo.nome}"?${aviso}`)) {
      atualizarCliente(cliente.id, (c) => removerCargo(c, cargo.id));
    }
  };

  return (
    <section aria-labelledby="titulo-gente" className="p-4">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="titulo-gente" className="sr-only">Gente</h2>
          <p className="text-sm font-medium text-gray-900 tabular-nums">
            {plural(cliente.cargos.length, "cargo", "cargos")}
            {pessoas > 0 && <span className="font-normal text-gray-500"> · {plural(pessoas, "pessoa", "pessoas")}</span>}
          </p>
          <p className="mt-0.5 text-xs text-gray-500">Quem executa: cargos, pessoas e custo por hora usados nas atividades.</p>
        </div>
        {cliente.cargos.length > 0 && (
          <button onClick={adicionar} className={primario}><Plus size={15} aria-hidden="true" />Adicionar cargo</button>
        )}
      </header>

      {cliente.cargos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white px-6 py-10 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <Users size={24} aria-hidden="true" />
          </div>
          <h3 className="font-semibold text-gray-900">Comece pelos cargos da operação</h3>
          <p className="mx-auto mb-5 mt-2 max-w-sm text-sm text-gray-600">Sem cargos, o custo de pessoas fica manual em cada atividade.</p>
          <button onClick={adicionar} className={primario}><Plus size={16} aria-hidden="true" />Adicionar cargo</button>
        </div>
      ) : (
        <ul aria-label="Cargos do cliente" className="space-y-2">
          {cliente.cargos.map((cargo) => {
            const uso = usos.get(cargo.id)!;
            return (
              <li key={cargo.id} className="flex items-start gap-2 rounded-lg border border-gray-200 bg-white p-3">
                <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_8.5rem] gap-x-3 gap-y-2 max-sm:grid-cols-2">
                  <div className="min-w-0 max-sm:col-span-2">
                    <label className="mb-1 block text-xs text-gray-500" htmlFor={`nome-${cargo.id}`}>Nome</label>
                    <input autoComplete="off" maxLength={MAX_NOME}
                      id={`nome-${cargo.id}`}
                      value={cargo.nome}
                      onChange={(e) => alterar(cargo.id, { nome: e.target.value })}
                      title={cargo.nome}
                      className={`w-full rounded-md border border-gray-200 px-2 py-1 text-sm font-semibold text-gray-900 ${foco}`}
                    />
                    {cargoPendenteAtivo(cargo) && (
                      <span data-testid={`selo-pendente-${cargo.id}`} className="mt-1 inline-block rounded-md bg-amber-100 px-1.5 py-0.5 text-micro font-medium text-amber-800" title="Criado a partir do texto do rascunho: informe o custo/hora para o custo entrar nos totais.">
                        Pendente · informe o R$/h
                      </span>
                    )}
                    <p className="mt-2 text-xs text-gray-500" title={`Atual: ${formatarNumero(uso.atual)} · Proposto: ${formatarNumero(uso.proposto)} · ${plural(uso.fluxos, "fluxo", "fluxos")}. Cada versão conta separadamente.`}>
                      Usado em {plural(uso.total, "atividade", "atividades")}
                    </p>
                  </div>
                  <div>
                    <span className="mb-1 block text-xs text-gray-500" aria-hidden="true">Custo/hora</span>
                    {/* UX-21: um único campo, com R$ e /h dentro dele (antes: o valor aparecia duas vezes). */}
                    <div className="relative">
                      <span className="pointer-events-none absolute left-2 top-1/2 z-10 -translate-y-1/2 text-xs text-gray-500" aria-hidden="true">R$</span>
                      <CampoNumero maximo={MAXIMO.custoHora} valor={cargo.custoHora} onChange={(n) => alterar(cargo.id, { custoHora: n ?? 0 })} ariaLabel="Custo/hora (R$)" moeda className={`pl-7 pr-7 text-sm tabular-nums ${foco}`} />
                      <span className="pointer-events-none absolute right-2 top-1/2 z-10 -translate-y-1/2 text-xs text-gray-500" aria-hidden="true">/h</span>
                    </div>
                  </div>
                  <CalculadoraCustoHora aplicar={(custoHora) => alterar(cargo.id, { custoHora })} />
                  <label className="flex items-center gap-2 whitespace-nowrap text-xs text-gray-500 max-sm:order-1 max-sm:block" title="Número de pessoas no cargo (opcional): só informativo, não altera o custo/hora">
                    <span className="max-sm:mb-1 max-sm:block">Pessoas</span>
                    <CampoNumero maximo={MAXIMO.quantidade} valor={cargo.pessoas ?? null} permiteVazio placeholder="opcional" onChange={(n) => alterar(cargo.id, { pessoas: n })} ariaLabel={`Pessoas no cargo ${cargo.nome}`} className={`w-24 text-sm tabular-nums max-sm:w-full ${foco}`} />
                  </label>
                </div>
                <button onClick={() => remover(cargo)} aria-label={`Excluir cargo ${cargo.nome}`} title="Excluir cargo" className={`rounded-md p-2 text-gray-600 hover:bg-red-50 hover:text-red-600 ${foco}`}><Trash2 size={16} aria-hidden="true" /></button>
              </li>
            );
          })}
        </ul>
      )}
      {cliente.cargos.length > 0 && (
        <details className="mt-4 text-xs text-gray-500">
          <summary className={`w-fit cursor-pointer rounded-md ${foco}`}>Como definir o custo/hora</summary>
          <p className="mt-2 max-w-xl">Use salário e encargos divididos pelas horas trabalhadas. As atividades herdam o custo do cargo e permitem sobrescrever o valor. O uso soma Atual e Proposto de todos os fluxos deste cliente.</p>
        </details>
      )}
    </section>
  );
}
