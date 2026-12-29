"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Sparkles, Undo2 } from "lucide-react";
import { formatarDuracao, plural } from "@/lib/formato";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { useBlueprint } from "@/lib/store";
import { aplicarSugestao, desfazerSugestao, sugestaoFoiAlteradaManualmente, sugestoesAutomacao, transicaoModo, type Sugestao } from "@/lib/sugestoes";
import type { Cliente, Fluxo } from "@/lib/tipos";
import { comoSugestao, tituloSugestao } from "@/lib/i18n/calculo";
import { useI18n } from "./IdiomaProvider";

/** Sugestões de automação (do Atual) que o consultor aceita no Proposto, uma a uma, com desfazer. */
export default function SugestoesAutomacao({ fluxo, cliente, criarCopia }: { fluxo: Fluxo; cliente: Cliente; criarCopia?: () => void }) {
  const { t } = useI18n();
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const atualizarFluxo = useBlueprint((s) => s.atualizarFluxo);
  const selecionar = useBlueprint((s) => s.selecionar);
  const r = useMemo(() => sugestoesAutomacao(fluxo, cliente), [fluxo, cliente]);
  // Atividade que o consultor já tirou do Proposto não é mais sugestão: some da lista (sem ruído).
  const sugestoes = r.sugestoes.filter((s) => s.estado !== "sem-alvo");
  const semDados = r.semDados;
  if (!criarCopia && sugestoes.length === 0 && semDados.length === 0) return null;

  const aplicar = (s: Sugestao) => atualizarFluxo(cliente.id, fluxo.id, (f) => aplicarSugestao(f, s));
  const desfazer = (s: Sugestao) => atualizarFluxo(cliente.id, fluxo.id, (f) => desfazerSugestao(f, s.noId));
  const ver = (s: Sugestao) => selecionar({ cenario: "proposto", visao: "desenho", etapaSelecionadaId: s.noId });
  // O título gravado no Proposto fica em pt-BR; na tela ele segue o idioma, pelo id da regra.
  const tituloDe = tituloSugestao;
  const comoDe = comoSugestao;

  return (
    <section className="text-xs" aria-label={t("sugestao.secao")} data-testid="sugestoes-automacao">
      <h3 className="mb-1 flex items-center gap-1.5 font-medium text-gray-700">
        <Sparkles size={13} aria-hidden="true" className="text-blue-600" /> {t("sugestao.titulo")}
      </h3>
      {criarCopia ? (
        <button type="button" onClick={criarCopia} className="mb-2 text-blue-700 underline">{t("sugestao.criarCopia")}</button>
      ) : <p className="mb-2 text-gray-500">
        {t("sugestao.aplicarAltera")}{fluxo.proposto ? "" : ` ${t("sugestao.criadoDoAtual")}`}. {t("sugestao.podeDesfazer")}
      </p>}
      {sugestoes.length === 0 && semDados.length === 0 && <p className="text-gray-500">{t("sugestao.nenhuma")}</p>}
      {sugestoes.length > 0 && (
        <ul className="space-y-1.5">
          {sugestoes.map((s) => (
            <li key={s.id} data-sugestao={s.id} data-estado={s.estado} className={`rounded-md p-2 ring-1 ${s.estado === "aplicada" ? "bg-blue-50 ring-blue-200" : "ring-gray-200"}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium text-gray-800">{tituloDe(s)}</div>
                  <div className="truncate text-gray-600" title={s.atividade}>{s.atividade}</div>
                </div>
                <span className="whitespace-nowrap font-medium tabular-nums text-economia" title={t("sugestao.variacao")}>
                  {s.economiaMensal < 0 ? "↑" : "↓"} {formatarBRL(Math.abs(s.economiaMensal), "mês")}
                </span>
              </div>
              <div className="mt-1 text-gray-500" title={comoDe(s)}>
                {formatarDuracao(s.tempoAntes)} → {formatarDuracao(s.tempoDepois)} · {transicaoModo(s)}
              </div>
              <div className="mt-1.5 flex items-center gap-3">
                {s.estado === "aplicada" ? (
                  <>
                    <span className="text-blue-700">{t("sugestao.aplicada")}</span>
                    {!criarCopia && <button onClick={() => ver(s)} className="text-blue-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
                      {t("sugestao.ver")}
                    </button>}
                    {!criarCopia && <button
                      onClick={() => sugestaoFoiAlteradaManualmente(fluxo, s.noId) ? setConfirmar(s.id) : desfazer(s)}
                      aria-label={`${t("sugestao.desfazerAria")} ${tituloDe(s)} ${t("sugestao.em")} ${s.atividade}`}
                      className="ml-auto inline-flex items-center gap-1 text-gray-600 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <Undo2 size={12} aria-hidden="true" /> {t("comum.desfazer")}
                    </button>}
                  </>
                ) : (
                  <button
                    disabled={!!criarCopia}
                    onClick={() => aplicar(s)}
                    aria-label={`${t("sugestao.aplicarAria")} ${tituloDe(s)} ${t("sugestao.em")} ${s.atividade}`}
                    title={comoDe(s)}
                    className="rounded-md border border-blue-300 bg-white px-2 py-0.5 font-medium text-blue-800 hover:bg-blue-50 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                  >
                    {t("sugestao.aplicar")}
                  </button>
                )}
              </div>
              {s.estado === "aplicada" && confirmar === s.id && (
                <div className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-amber-900">
                  <p role="alert">{t("sugestao.confirmar")}</p>
                  <div className="mt-2 flex gap-3 font-medium underline">
                    <button onClick={() => { setConfirmar(null); desfazer(s); }}>{t("sugestao.restaurar")}</button>
                    <button onClick={() => setConfirmar(null)}>{t("comum.cancelar")}</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {semDados.length > 0 && (
        <p className="mt-2 flex items-start gap-1.5 text-amber-700" data-testid="sugestoes-sem-dados">
          <AlertTriangle size={12} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            {plural(semDados.length, t("sugestao.atividadeSem"), t("sugestao.atividadesSem"))} {t("sugestao.complete")} ({semDados.slice(0, 2).map((d) => d.nome).join(", ")}
            {semDados.length > 2 ? "…" : ""}).
          </span>
        </p>
      )}
      <details className="mt-1 text-gray-500">
        <summary className="cursor-pointer">{t("sugestao.comoSugerimos")}</summary>
        <p className="mt-1">{t("sugestao.regra")}</p>
      </details>
    </section>
  );
}
