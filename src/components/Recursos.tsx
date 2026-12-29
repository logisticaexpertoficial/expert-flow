"use client";

import { focoComRecuo as foco } from "@/lib/foco";
import { useDialogo } from "./Dialogo";

import { useState } from "react";
import { Wrench, Plus } from "lucide-react";
import { plural, formatarHoras, formatarNumero } from "@/lib/formato";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { useI18n } from "./IdiomaProvider";
import { novoId } from "@/lib/id";
import { removerRecurso } from "@/lib/operacoes";
import {
  adicionarTipo,
  chaveNomeTipo,
  custoRecurso,
  duplicarRecurso,
  excluirTipo,
  inserirCopia,
  nomeTipo,
  novoRecurso,
  renomearTipo,
  resumoRecursos,
  TIPO_OUTRO,
  tiposDoCliente,
  usoDosRecursos,
  usoDosTipos,
} from "@/lib/recursos";
import { useBlueprint, useClienteAtual } from "@/lib/store";
import type { Recurso } from "@/lib/tipos";
import { ItemRecurso, type AcoesTipos } from "./ItemRecurso";

const primario = `inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white shadow hover:bg-blue-700 ${foco}`;

/**
 * Cadastro "Recursos" (v0.5.5 → v0.5.6): equipamentos e ativos físicos, agora com dimensionamento
 * e custo operacional. Lista enxuta (nome, conta e custo); o editor abre no próprio item.
 */
export default function Recursos() {
  const { t } = useI18n();
  const { confirmar } = useDialogo();
  const cliente = useClienteAtual();
  const atualizarCliente = useBlueprint((s) => s.atualizarCliente);
  // v0.5.7: com um só recurso o editor já vem aberto (nada escondido atrás de um clique).
  const [abertos, setAbertos] = useState<Set<string>>(() => new Set(cliente?.recursos.length === 1 ? [cliente.recursos[0].id] : []));
  if (!cliente) return null;
  const usos = usoDosRecursos(cliente);
  const resumo = resumoRecursos(cliente.recursos);
  const semVinculo = cliente.recursos.filter((r) => usos.get(r.id)!.total === 0 && custoRecurso(r).mensal > 0);
  const semVinculoMensal = semVinculo.reduce((s, r) => s + custoRecurso(r).mensal, 0);

  const abrir = (id: string, aberto: boolean) =>
    setAbertos((a) => {
      const n = new Set(a);
      if (aberto) n.add(id);
      else n.delete(id);
      return n;
    });
  const alterar = (id: string, parcial: Partial<Recurso>) =>
    atualizarCliente(cliente.id, (c) => ({ ...c, recursos: c.recursos.map((r) => (r.id === id ? { ...r, ...parcial } : r)) }));
  const adicionar = () => {
    const id = novoId("rec-");
    atualizarCliente(cliente.id, (c) => ({ ...c, recursos: [...c.recursos, { ...novoRecurso(id, c.recursos.length + 1), modoCusto: "hora" as const }] })); // UX-24: recurso novo pede só o R$/h; "mensal ÷ horas" é o modo avançado
    abrir(id, true);
  };
  const duplicar = (r: Recurso) => {
    const id = novoId("rec-");
    atualizarCliente(cliente.id, (c) => ({ ...c, recursos: inserirCopia(c.recursos, r.id, duplicarRecurso(r, id)) }));
    abrir(id, true);
  };
  // v0.5.9 — catálogo de tipos do cliente (sem enum fechado): adicionar, renomear e excluir.
  const tipos = tiposDoCliente(cliente);
  const usoTipos = usoDosTipos(cliente.recursos);
  const acoesTipos: AcoesTipos = {
    criar: (nome) => {
      const atual = tiposDoCliente(useBlueprint.getState().dados?.clientes.find((c) => c.id === cliente.id) ?? cliente);
      const existente = atual.find((tipo) => chaveNomeTipo(tipo.nome) === chaveNomeTipo(nome));
      const id = novoId("tipo-");
      const res = adicionarTipo(atual, id, nome);
      if (!res.ok) return existente ? { id: existente.id, existente: true } : { erro: res.erro };
      atualizarCliente(cliente.id, (c) => ({ ...c, tiposRecurso: res.tipos }));
      return { id, existente: false };
    },
    renomear: (id, nome) => {
      const res = renomearTipo(tiposDoCliente(cliente), id, nome);
      if (!res.ok) return res.erro;
      atualizarCliente(cliente.id, (c) => ({ ...c, tiposRecurso: res.tipos }));
      return null;
    },
    excluir: async (alvo) => {
      const n = usoTipos.get(alvo.id) ?? 0;
      if (n > 0) {
        const ok = await confirmar(
          `${t("recurso.excluirTipoPergunta", { nome: alvo.nome })}\n\n${plural(n, t("recurso.equipamentoUsa"), t("recurso.equipamentosUsam"))} ${t("recurso.esteTipo")} ${n === 1 ? t("recurso.passa") : t("recurso.passam")} ${t("recurso.paraOutro", { outro: nomeTipo(tipos, TIPO_OUTRO), nome: alvo.nome })}`,
        );
        if (!ok) return;
      }
      atualizarCliente(cliente.id, (c) => excluirTipo(c, alvo.id));
    },
  };

  const remover = async (r: Recurso) => {
    const total = usos.get(r.id)!.total;
    const aviso = total ? `\n\n${t("cadastro.seraDesmarcado")} ${plural(total, t("comum.atividade"), t("comum.atividades"))}.` : "";
    if (await confirmar(`${t("recurso.confirmarExclusao", { nome: r.nome })}${aviso}`)) {
      atualizarCliente(cliente.id, (c) => removerRecurso(c, r.id));
    }
  };

  return (
    <section aria-labelledby="titulo-recursos" className="p-4">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="titulo-recursos" className="sr-only">{t("composicao.equipamentos")}</h2>
          <p className="text-sm font-medium text-gray-900 tabular-nums">{plural(cliente.recursos.length, t("comum.equipamento"), t("comum.equipamentos"))}</p>
          <p className="mt-0.5 text-xs text-gray-500">{t("recurso.subtitulo")}</p>
        </div>
        {cliente.recursos.length > 0 && (
          <button onClick={adicionar} className={primario}><Plus size={15} aria-hidden="true" />{t("recurso.adicionar")}</button>
        )}
      </header>

      {cliente.recursos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white px-6 py-10 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <Wrench size={24} aria-hidden="true" />
          </div>
          <h3 className="font-semibold text-gray-900">{t("recurso.vazioTitulo")}</h3>
          <p className="mx-auto mb-5 mt-2 max-w-sm text-sm text-gray-600">{t("recurso.vazioTexto")}</p>
          <button onClick={adicionar} className={primario}><Plus size={16} aria-hidden="true" />{t("recurso.adicionar")}</button>
        </div>
      ) : (
        <>
          <div data-testid="total-equipamentos" className="mb-3 rounded-lg border border-gray-200 bg-white p-3">
            <p className="text-xs text-gray-500">{t("recurso.custoEstimado")}</p>
            <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 tabular-nums">
              <span className="numero-heroi text-gray-900">{formatarBRL(resumo.custoMensal, "mês")}</span>
              <span className="text-sm text-gray-500">· {formatarBRL(resumo.custoAnual, "ano")}</span>
            </p>
            <p className="mt-1 text-xs text-gray-500 tabular-nums">
              {plural(resumo.unidades, t("recurso.unidade"), t("recurso.unidades"))} · {formatarHoras(resumo.horasTotais)} {t("recurso.previstasMes")}
              {resumo.incompletos > 0 && (
                <span className="text-amber-700"> · {plural(resumo.incompletos, t("recurso.comDadoFaltando"), t("recurso.comDadosFaltando"))}</span>
              )}
            </p>
            {semVinculo.length > 0 && (
              <p className="mt-1 text-xs text-gray-500" data-testid="aviso-sem-vinculo">
                {formatarBRL(semVinculoMensal, "mês")} {t("recurso.de")} {plural(semVinculo.length, t("recurso.semVinculo"), t("recurso.variosSemVinculo"))}: {t("recurso.vincule")}
              </p>
            )}
          </div>
          <ul aria-label={t("recurso.lista")} className="space-y-2">
            {cliente.recursos.map((r) => (
              <ItemRecurso
                key={r.id}
                r={r}
                usoTotal={usos.get(r.id)!.total}
                usoTitulo={(() => {
                  const u = usos.get(r.id)!;
                  return `${t("comum.atual")}: ${formatarNumero(u.atual)} · ${t("comum.proposto")}: ${formatarNumero(u.proposto)} · ${plural(u.fluxos, t("compartilhado.fluxo"), t("compartilhado.fluxos"))}. ${t("cadastro.cadaVersao")}`;
                })()}
                sistemas={cliente.sistemas}
                tipos={tipos}
                usoTipos={usoTipos}
                acoesTipos={acoesTipos}
                aberto={abertos.has(r.id)}
                onAbrir={(v) => abrir(r.id, v)}
                onAlterar={(p) => alterar(r.id, p)}
                onDuplicar={() => duplicar(r)}
                onRemover={() => remover(r)}
              />
            ))}
          </ul>
          <details className="mt-4 text-xs text-gray-500">
            <summary className={`w-fit cursor-pointer rounded-md ${foco}`}>{t("recurso.comoEntram")}</summary>
            <p className="mt-2 max-w-xl">{t("regra.equipamentos")}</p>
            <p className="mt-2 max-w-xl">{t("regra.antiduplicidade")}</p>
          </details>
        </>
      )}
    </section>
  );
}
