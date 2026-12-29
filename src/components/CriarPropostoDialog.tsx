"use client";

import { useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { alternarSugestao, criarPropostoComSugestoes, economiaDasMarcadas, topoDeCusto } from "@/lib/criarGuiado";
import { resumoCenario } from "@/lib/custos";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { tituloSugestao } from "@/lib/i18n/calculo";
import { useI18n } from "./IdiomaProvider";
import { foco } from "@/lib/foco";
import { usePreferencias } from "@/lib/preferencias";
import { sugestoesAutomacao } from "@/lib/sugestoes";
import { useBlueprint, useClienteAtual, useFluxoAtual } from "@/lib/store";
import { useFocoNoModal } from "./useFocoNoModal";

/**
 * UX-30 (enxuto): antes de criar o Proposto mostra onde o Atual gasta mais e deixa aplicar sugestões já na criação.
 * Nada é gravado até "Criar proposto"; o Atual não muda; mesma conta (motor e regras de Sugestões) de sempre.
 */
export default function CriarPropostoDialog() {
  const { t, idioma } = useI18n();
  const aberto = usePreferencias((s) => s.criarPropostoAberto);
  const abrir = usePreferencias((s) => s.abrirCriarProposto);
  const cliente = useClienteAtual();
  const fluxo = useFluxoAtual();
  const atualizarFluxo = useBlueprint((s) => s.atualizarFluxo);
  const selecionar = useBlueprint((s) => s.selecionar);
  const visao = useBlueprint((s) => s.visao);
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set());
  const modal = useRef<HTMLDivElement>(null);
  const ativo = aberto && !!cliente && !!fluxo && !fluxo.proposto;
  useFocoNoModal(modal, ativo);
  const topo = useMemo(() => {
    void idioma;
    return cliente && fluxo ? topoDeCusto(resumoCenario(fluxo.atual, cliente)) : [];
  }, [cliente, fluxo, idioma]);
  const sugestoes = useMemo(() => (cliente && fluxo ? sugestoesAutomacao(fluxo, cliente).sugestoes : []), [cliente, fluxo]);
  if (!ativo || !cliente || !fluxo) return null;
  const fechar = () => { setMarcadas(new Set()); abrir(false); };
  const criar = () => {
    const aplicar = sugestoes.filter((s) => marcadas.has(s.id));
    atualizarFluxo(cliente.id, fluxo.id, (f) => criarPropostoComSugestoes(f, aplicar));
    selecionar({ cenario: "proposto", visao: visao === "tabela" ? "tabela" : "desenho", etapaSelecionadaId: null });
    fechar();
  };
  const economia = economiaDasMarcadas(marcadas, sugestoes);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-950/50 p-4 max-sm:p-2" onPointerDown={(e) => e.target === e.currentTarget && fechar()}>
      <div ref={modal} role="dialog" aria-modal="true" aria-labelledby="criar-proposto-titulo" tabIndex={-1} data-testid="criar-proposto-dialogo"
        onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); fechar(); } }}
        className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-xl border border-gray-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 id="criar-proposto-titulo" className="text-base font-semibold text-gray-900">{t("criarProposto.titulo")}</h2>
            <p className="mt-0.5 text-sm text-gray-600">{t("criarProposto.intro")}</p>
          </div>
          <button type="button" onClick={fechar} aria-label={t("comum.fechar")} className={`rounded-md p-1 text-gray-600 hover:bg-gray-100 ${foco}`}><X size={16} aria-hidden="true" /></button>
        </div>
        <div className="space-y-5 overflow-auto px-5 py-4 text-sm">
          <section aria-label={t("criarProposto.onde")} data-testid="criar-proposto-topo">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-600">{t("criarProposto.onde")}</h3>
            {topo.length === 0 ? <p className="text-gray-600">{t("criarProposto.semCusto")}</p> : (
              <ul className="space-y-2">
                {topo.map((l) => (
                  <li key={l.id}>
                    <div className="flex items-baseline gap-2"><span className="min-w-0 flex-1 truncate text-gray-900">{l.nome}</span><span className="tabular-nums text-gray-900">{formatarBRL(l.mensal, "mês")}</span><span className="w-9 text-right text-xs tabular-nums text-gray-600">{l.pct}%</span></div>
                    <div className="mt-1 h-1.5 rounded-md bg-gray-200" aria-hidden="true"><div className="h-1.5 rounded-md bg-blue-600" style={{ width: `${l.pct}%` }} /></div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {sugestoes.length > 0 && (
            <section aria-label={t("criarProposto.sugestoesAria")} data-testid="criar-proposto-sugestoes">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-600">{t("criarProposto.sugestoes")}</h3>
              <ul className="space-y-1.5">
                {sugestoes.map((s) => (
                  <li key={s.id}>
                    <label className="flex cursor-pointer items-start gap-2 rounded-md p-2 ring-1 ring-gray-200 has-[:checked]:bg-blue-50 has-[:checked]:ring-blue-300">
                      <input type="checkbox" data-testid="criar-proposto-sugestao" checked={marcadas.has(s.id)} onChange={() => setMarcadas(alternarSugestao(marcadas, sugestoes, s.id))} className={`mt-0.5 ${foco}`} />
                      <span className="min-w-0 flex-1"><span className="block font-medium text-gray-900">{tituloSugestao(s)}</span><span className="block truncate text-gray-600">{s.atividade}</span></span>
                      <span className="whitespace-nowrap font-medium tabular-nums text-economia">↓ {formatarBRL(s.economiaMensal, "mês")}</span>
                    </label>
                  </li>
                ))}
              </ul>
              {marcadas.size > 0 && (
                <p data-testid="criar-proposto-economia" className="mt-2 rounded-md bg-economia-fundo px-3 py-2 text-economia-escuro">
                  <b>{t("criarProposto.estimativa")}</b> {t("criarProposto.rascunho")} {formatarBRL(economia, "mês")} {t("criarProposto.soPessoas")}
                </p>
              )}
            </section>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t px-5 py-3">
          <button type="button" onClick={fechar} className={`rounded-md border px-3 py-1.5 text-sm text-gray-800 hover:bg-gray-50 ${foco}`}>{t("comum.cancelar")}</button>
          <button type="button" data-testid="criar-proposto-confirmar" onClick={criar} className={`rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 ${foco}`}>{t("criarProposto.titulo")}</button>
        </div>
      </div>
    </div>
  );
}
