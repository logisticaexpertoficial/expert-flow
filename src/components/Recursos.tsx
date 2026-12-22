"use client";

import { focoComRecuo as foco } from "@/lib/foco";
import { useDialogo } from "./Dialogo";

import { useState } from "react";
import { Forklift, Plus } from "lucide-react";
import { plural, formatarBRL, formatarHoras, formatarNumero } from "@/lib/formato";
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
import { REGRA_ANTIDUPLICIDADE, REGRA_EQUIPAMENTOS } from "./textos";
import { ItemRecurso, type AcoesTipos } from "./ItemRecurso";

const primario = `inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white shadow hover:bg-blue-700 ${foco}`;

/**
 * Cadastro "Recursos" (v0.5.5 → v0.5.6): equipamentos e ativos físicos, agora com dimensionamento
 * e custo operacional. Lista enxuta (nome, conta e custo); o editor abre no próprio item.
 */
export default function Recursos() {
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
      const existente = atual.find((t) => chaveNomeTipo(t.nome) === chaveNomeTipo(nome));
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
    excluir: async (t) => {
      const n = usoTipos.get(t.id) ?? 0;
      if (n > 0) {
        const ok = await confirmar(
          `Excluir o tipo "${t.nome}"?\n\n${plural(n, "recurso usa", "recursos usam")} este tipo e ${n === 1 ? "passa" : "passam"} para "${nomeTipo(tipos, TIPO_OUTRO)}" com a descrição "${t.nome}" — nada se perde.`,
        );
        if (!ok) return;
      }
      atualizarCliente(cliente.id, (c) => excluirTipo(c, t.id));
    },
  };

  const remover = async (r: Recurso) => {
    const total = usos.get(r.id)!.total;
    const aviso = total ? `\n\nEle será desmarcado de ${plural(total, "atividade", "atividades")}.` : "";
    if (await confirmar(`Excluir o recurso "${r.nome}"?${aviso}`)) {
      atualizarCliente(cliente.id, (c) => removerRecurso(c, r.id));
    }
  };

  return (
    <section aria-labelledby="titulo-recursos" className="p-4">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="titulo-recursos" className="sr-only">Recursos</h2>
          <p className="text-sm font-medium text-gray-900 tabular-nums">{plural(cliente.recursos.length, "recurso", "recursos")}</p>
          <p className="mt-0.5 text-xs text-gray-500">Equipamentos e ativos físicos: quantos, quantas horas e quanto custa a hora.{cliente.recursos.length > 0 && " Clique em um recurso para editar; tudo salva sozinho."}</p>
        </div>
        {cliente.recursos.length > 0 && (
          <button onClick={adicionar} className={primario}><Plus size={15} aria-hidden="true" />Adicionar recurso</button>
        )}
      </header>

      {cliente.recursos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white px-6 py-10 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <Forklift size={24} aria-hidden="true" />
          </div>
          <h3 className="font-semibold text-gray-900">Traga o chão da operação para o mapa</h3>
          <p className="mx-auto mb-5 mt-2 max-w-sm text-sm text-gray-600">Cadastre empilhadeiras, esteiras, docas e impressoras, com horas previstas e custo/hora, e vincule-os às atividades. O custo estimado entra no total do fluxo.</p>
          <button onClick={adicionar} className={primario}><Plus size={16} aria-hidden="true" />Adicionar recurso</button>
        </div>
      ) : (
        <>
          <div data-testid="total-equipamentos" className="mb-3 rounded-lg border border-gray-200 bg-white p-3">
            <p className="text-xs text-gray-500">Custo estimado dos equipamentos</p>
            <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 tabular-nums">
              <span className="numero-heroi text-gray-900">{formatarBRL(resumo.custoMensal, "mês")}</span>
              <span className="text-sm text-gray-500">· {formatarBRL(resumo.custoAnual, "ano")}</span>
            </p>
            <p className="mt-1 text-xs text-gray-500 tabular-nums">
              {plural(resumo.unidades, "unidade", "unidades")} · {formatarHoras(resumo.horasTotais)} previstas/mês
              {resumo.incompletos > 0 && (
                <span className="text-amber-700"> · {plural(resumo.incompletos, "recurso com dado faltando", "recursos com dados faltando")}</span>
              )}
            </p>
            {semVinculo.length > 0 && (
              <p className="mt-1 text-xs text-gray-500" data-testid="aviso-sem-vinculo">
                {formatarBRL(semVinculoMensal, "mês")} de {plural(semVinculo.length, "recurso sem vínculo", "recursos sem vínculo")}: vincule a uma atividade para entrar no total do fluxo.
              </p>
            )}
          </div>
          <ul aria-label="Recursos do cliente" className="space-y-2">
            {cliente.recursos.map((r) => (
              <ItemRecurso
                key={r.id}
                r={r}
                usoTotal={usos.get(r.id)!.total}
                usoTitulo={(() => {
                  const u = usos.get(r.id)!;
                  return `Atual: ${formatarNumero(u.atual)} · Proposto: ${formatarNumero(u.proposto)} · ${plural(u.fluxos, "fluxo", "fluxos")}. Cada versão conta separadamente.`;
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
            <summary className={`w-fit cursor-pointer rounded-md ${foco}`}>Como os recursos entram na conta</summary>
            <p className="mt-2 max-w-xl">{REGRA_EQUIPAMENTOS}</p>
            <p className="mt-2 max-w-xl">{REGRA_ANTIDUPLICIDADE}</p>
          </details>
        </>
      )}
    </section>
  );
}
