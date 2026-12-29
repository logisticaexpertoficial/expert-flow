"use client";

import { MAX_NOME } from "@/lib/limitesEntrada";
import { focoComRecuo as foco } from "@/lib/foco";
import { cargoPendenteAtivo } from "@/lib/rascunho";
import { useDialogo } from "./Dialogo";

import { Plus, Trash2, Users } from "lucide-react";
import { plural, formatarNumero } from "@/lib/formato";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { useI18n } from "./IdiomaProvider";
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
  const { t } = useI18n();
  const { confirmar } = useDialogo();
  const cliente = useClienteAtual();
  const atualizarCliente = useBlueprint((s) => s.atualizarCliente);
  if (!cliente) return null;

  const usos = usoDosCargos(cliente);
  const pessoas = cliente.cargos.reduce((soma, c) => soma + (c.pessoas ?? 0), 0);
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
      ? `\n\n${plural(total, t("gente.atividadeVinculada"), t("gente.atividadesVinculadas"))} ${t("gente.avisoExclusao", { valor: formatarBRL(cargo.custoHora, "h") })}`
      : "";
    if (await confirmar(`${t("gente.confirmarExclusao", { nome: cargo.nome })}${aviso}`)) {
      atualizarCliente(cliente.id, (c) => removerCargo(c, cargo.id));
    }
  };

  return (
    <section aria-labelledby="titulo-gente" className="p-4">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="titulo-gente" className="sr-only">{t("composicao.gente")}</h2>
          <p className="text-sm font-medium text-gray-900 tabular-nums">
            {plural(cliente.cargos.length, t("comum.cargo"), t("comum.cargos"))}
            {pessoas > 0 && <span className="font-normal text-gray-500"> · {plural(pessoas, t("gente.pessoa"), t("gente.pessoas"))}</span>}
          </p>
          <p className="mt-0.5 text-xs text-gray-500">{t("gente.subtitulo")}</p>
        </div>
        {cliente.cargos.length > 0 && (
          <button onClick={adicionar} className={primario}><Plus size={15} aria-hidden="true" />{t("gente.adicionar")}</button>
        )}
      </header>

      {cliente.cargos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white px-6 py-10 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <Users size={24} aria-hidden="true" />
          </div>
          <h3 className="font-semibold text-gray-900">{t("gente.comece")}</h3>
          <p className="mx-auto mb-5 mt-2 max-w-sm text-sm text-gray-600">{t("gente.semCargos")}</p>
          <button onClick={adicionar} className={primario}><Plus size={16} aria-hidden="true" />{t("gente.adicionar")}</button>
        </div>
      ) : (
        <ul aria-label={t("gente.lista")} className="space-y-2">
          {cliente.cargos.map((cargo) => {
            const uso = usos.get(cargo.id)!;
            return (
              <li key={cargo.id} className="flex items-start gap-2 rounded-lg border border-gray-200 bg-white p-3">
                <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_8.5rem] gap-x-3 gap-y-2 max-sm:grid-cols-2">
                  <div className="min-w-0 max-sm:col-span-2">
                    <label className="mb-1 block text-xs text-gray-500" htmlFor={`nome-${cargo.id}`}>{t("dialogo.nome")}</label>
                    <input autoComplete="off" maxLength={MAX_NOME}
                      id={`nome-${cargo.id}`}
                      value={cargo.nome}
                      onChange={(e) => alterar(cargo.id, { nome: e.target.value })}
                      title={cargo.nome}
                      className={`w-full rounded-md border border-gray-200 px-2 py-1 text-sm font-semibold text-gray-900 ${foco}`}
                    />
                    {cargoPendenteAtivo(cargo) && (
                      <span data-testid={`selo-pendente-${cargo.id}`} className="mt-1 inline-block rounded-md bg-amber-100 px-1.5 py-0.5 text-micro font-medium text-amber-800" title={t("gente.pendenteDica")}>
                        {t("gente.pendente")}
                      </span>
                    )}
                    <p className="mt-2 text-xs text-gray-500" title={`${t("comum.atual")}: ${formatarNumero(uso.atual)} · ${t("comum.proposto")}: ${formatarNumero(uso.proposto)} · ${plural(uso.fluxos, t("compartilhado.fluxo"), t("compartilhado.fluxos"))}. ${t("cadastro.cadaVersao")}`}>
                      {t("cadastro.usadoEm")} {plural(uso.total, t("comum.atividade"), t("comum.atividades"))}
                    </p>
                  </div>
                  <div>
                    <span className="mb-1 block text-xs text-gray-500" aria-hidden="true">{t("taxa.custoHora")}</span>
                    {/* UX-21: um único campo, com R$ e /h dentro dele (antes: o valor aparecia duas vezes). */}
                    <div className="relative">
                      <span className="pointer-events-none absolute left-2 top-1/2 z-10 -translate-y-1/2 text-xs text-gray-500" aria-hidden="true">R$</span>
                      <CampoNumero maximo={MAXIMO.custoHora} valor={cargo.custoHora} onChange={(n) => alterar(cargo.id, { custoHora: n ?? 0 })} ariaLabel={t("gente.custoHoraReais")} moeda className={`pl-7 pr-7 text-sm tabular-nums ${foco}`} />
                      <span className="pointer-events-none absolute right-2 top-1/2 z-10 -translate-y-1/2 text-xs text-gray-500" aria-hidden="true">/h</span>
                    </div>
                  </div>
                  <CalculadoraCustoHora aplicar={(custoHora) => alterar(cargo.id, { custoHora })} />
                  <label className="flex items-center gap-2 whitespace-nowrap text-xs text-gray-500 max-sm:order-1 max-sm:block" title={t("gente.pessoasDica")}>
                    <span className="max-sm:mb-1 max-sm:block">{t("painel.pessoas")}</span>
                    <CampoNumero maximo={MAXIMO.quantidade} valor={cargo.pessoas ?? null} permiteVazio placeholder={t("comum.opcional")} onChange={(n) => alterar(cargo.id, { pessoas: n })} ariaLabel={`${t("gente.pessoasNoCargo")} ${cargo.nome}`} className={`w-24 text-sm tabular-nums max-sm:w-full ${foco}`} />
                  </label>
                </div>
                <button onClick={() => remover(cargo)} aria-label={`${t("gente.excluir")} ${cargo.nome}`} title={t("gente.excluir")} className={`rounded-md p-2 text-gray-600 hover:bg-red-50 hover:text-red-600 ${foco}`}><Trash2 size={16} aria-hidden="true" /></button>
              </li>
            );
          })}
        </ul>
      )}
      {cliente.cargos.length > 0 && (
        <details className="mt-4 text-xs text-gray-500">
          <summary className={`w-fit cursor-pointer rounded-md ${foco}`}>{t("gente.comoDefinir")}</summary>
          <p className="mt-2 max-w-xl">{t("gente.comoDefinirTexto")}</p>
        </details>
      )}
    </section>
  );
}
