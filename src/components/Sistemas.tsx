"use client";

import { MAX_NOME } from "@/lib/limitesEntrada";
import { focoComRecuo as foco } from "@/lib/foco";
import { useDialogo } from "./Dialogo";

import { useRef, useState } from "react";
import { ImagePlus, Monitor, Plus, Trash2, X } from "lucide-react";
import { plural, formatarNumero } from "@/lib/formato";
import { novoId } from "@/lib/id";
import { prepararLogo } from "@/lib/logo";
import { removerSistema } from "@/lib/operacoes";
import { usoDosSistemas } from "@/lib/sistemas";
import { useBlueprint, useClienteAtual } from "@/lib/store";
import type { Sistema } from "@/lib/tipos";
import { MAXIMO } from "@/lib/limitesNumericos";
import CampoNumero from "./CampoNumero";
import LogoSistema from "./LogoSistema";
import { useI18n } from "./IdiomaProvider";

const primario = `inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white shadow hover:bg-blue-700 ${foco}`;

export default function Sistemas() {
  const { t } = useI18n();
  const { confirmar } = useDialogo();
  const cliente = useClienteAtual();
  const atualizarCliente = useBlueprint((s) => s.atualizarCliente);
  if (!cliente) return null;
  const usos = usoDosSistemas(cliente);

  const alterar = (id: string, parcial: Partial<Sistema>) =>
    atualizarCliente(cliente.id, (c) => ({ ...c, sistemas: c.sistemas.map((s) => (s.id === id ? { ...s, ...parcial } : s)) }));
  const adicionar = () =>
    atualizarCliente(cliente.id, (c) => ({
      ...c,
      sistemas: [...c.sistemas, { id: novoId("sis-"), nome: `Sistema ${c.sistemas.length + 1}`, logo: null, custoMensal: 0, custoPorUso: null }],
    }));
  const remover = async (s: Sistema) => {
    const total = usos.get(s.id)!.total;
    const aviso = total ? `\n\n${t("cadastro.seraDesmarcado")} ${plural(total, t("comum.atividade"), t("comum.atividades"))}.` : "";
    if (await confirmar(`${t("sistema.confirmarExclusao", { nome: s.nome })}${aviso}`)) {
      atualizarCliente(cliente.id, (c) => removerSistema(c, s.id));
    }
  };

  return (
    <section aria-labelledby="titulo-sistemas" className="p-4">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="titulo-sistemas" className="sr-only">{t("card.sistemas")}</h2>
          <p className="text-sm font-medium text-gray-900 tabular-nums">{plural(cliente.sistemas.length, t("comum.sistema"), t("comum.sistemas"))}</p>
          <p className="mt-0.5 text-xs text-gray-500">{t("sistema.subtitulo")}</p>
        </div>
        {cliente.sistemas.length > 0 && (
          <button onClick={adicionar} className={primario}><Plus size={15} aria-hidden="true" />{t("sistema.adicionar")}</button>
        )}
      </header>

      {cliente.sistemas.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white px-6 py-10 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <Monitor size={24} aria-hidden="true" />
          </div>
          <h3 className="font-semibold text-gray-900">{t("sistema.vazioTitulo")}</h3>
          <p className="mx-auto mb-5 mt-2 max-w-sm text-sm text-gray-600">{t("sistema.vazioTexto")}</p>
          <button onClick={adicionar} className={primario}><Plus size={16} aria-hidden="true" />{t("sistema.adicionar")}</button>
        </div>
      ) : (
        <ul aria-label={t("sistema.lista")} className="space-y-2">
          {cliente.sistemas.map((s) => {
            const uso = usos.get(s.id)!;
            return (
              <li key={s.id} className="flex items-start gap-2 rounded-lg border border-gray-200 bg-white p-3">
                <div className="grid min-w-0 flex-1 gap-3">
                  <CampoLogo sistema={s} onChange={(logo) => alterar(s.id, { logo })} />
                  <div className="min-w-0">
                    <label htmlFor={`nome-${s.id}`} className="mb-1 block text-xs text-gray-500">{t("dialogo.nome")}</label>
                    <input autoComplete="off" maxLength={MAX_NOME} id={`nome-${s.id}`} aria-label={t("sistema.nome")} value={s.nome}
                      onChange={(e) => alterar(s.id, { nome: e.target.value })}
                      className={`w-full rounded-md border border-gray-200 px-2 py-1 text-sm font-semibold text-gray-900 ${foco}`} />
                    <p className="mt-2 text-xs text-gray-500" title={`${t("comum.atual")}: ${formatarNumero(uso.atual)} · ${t("comum.proposto")}: ${formatarNumero(uso.proposto)} · ${plural(uso.fluxos, t("compartilhado.fluxo"), t("compartilhado.fluxos"))}. ${t("cadastro.cadaVersao")}`}>
                      {t("cadastro.usadoEm")} {plural(uso.total, t("comum.atividade"), t("comum.atividades"))}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      {/* Auditoria N9: um único campo por valor, com R$ e a unidade dentro dele (antes o valor aparecia duas vezes). */}
                      <div>
                        <span className="mb-1 block text-xs text-gray-600">{t("sistema.mensalidade")}</span>
                        <div className="relative">
                          <span className="pointer-events-none absolute left-2 top-1/2 z-10 -translate-y-1/2 text-xs text-gray-600" aria-hidden="true">R$</span>
                          <CampoNumero maximo={MAXIMO.reaisPorMes} valor={s.custoMensal} onChange={(n) => alterar(s.id, { custoMensal: n ?? 0 })} ariaLabel={t("sistema.custoMensal")} moeda className={`pl-7 pr-11 text-sm tabular-nums ${foco}`} />
                          <span className="pointer-events-none absolute right-2 top-1/2 z-10 -translate-y-1/2 text-xs text-gray-600" aria-hidden="true">{t("unidade.porMes")}</span>
                        </div>
                      </div>
                      <div>
                        <span className="mb-1 block text-xs text-gray-600">{t("sistema.custoPorUso")} · {t("comum.opcional")}</span>
                        <div className="relative">
                          <span className="pointer-events-none absolute left-2 top-1/2 z-10 -translate-y-1/2 text-xs text-gray-600" aria-hidden="true">R$</span>
                          <CampoNumero maximo={MAXIMO.custoPorUso} valor={s.custoPorUso} permiteVazio placeholder="0,00" onChange={(n) => alterar(s.id, { custoPorUso: n })} ariaLabel={t("sistema.custoPorUso")} className={`pl-7 pr-9 text-sm tabular-nums ${foco}`} />
                          <span className="pointer-events-none absolute right-2 top-1/2 z-10 -translate-y-1/2 text-xs text-gray-600" aria-hidden="true">/{t("vinculo.uso")}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <button onClick={() => remover(s)} aria-label={`${t("sistema.excluir")} ${s.nome}`} title={t("sistema.excluir")} className={`rounded-md p-2 text-gray-600 hover:bg-red-50 hover:text-red-600 ${foco}`}><Trash2 size={16} aria-hidden="true" /></button>
              </li>
            );
          })}
        </ul>
      )}
      <details className="mt-4 text-xs text-gray-500">
        <summary className={`w-fit cursor-pointer rounded-md text-amber-800 ${foco}`}>{t("regra.sistemasCurta")}</summary>
        <p className="mt-2 max-w-xl">{t("regra.sistemas")}</p>
        <p className="mt-2 max-w-xl">{t("sistema.logosTexto")}</p>
      </details>
    </section>
  );
}

function CampoLogo({ sistema, onChange }: { sistema: Sistema; onChange: (logo: string | null) => void }) {
  const { t } = useI18n();
  const arquivo = useRef<HTMLInputElement>(null);
  const ocupado = useRef(false);
  const [processando, setProcessando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const escolher = async (f: File) => {
    if (ocupado.current) return;
    ocupado.current = true;
    setProcessando(true);
    setErro(null);
    try {
      const r = await prepararLogo(f);
      if (r.ok) onChange(r.dataUrl);
      else setErro(r.erro);
    } finally {
      ocupado.current = false;
      setProcessando(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={processando} aria-label={`${t("sistema.enviarArrastar")} ${sistema.nome}`}
        aria-describedby={`ajuda-logo-${sistema.id}`} aria-busy={processando}
        onClick={() => arquivo.current?.click()}
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = processando ? "none" : "copy"; setArrastando(true); }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setArrastando(false); }}
        onDrop={(e) => {
          e.preventDefault();
          setArrastando(false);
          const f = e.dataTransfer.files[0];
          if (f) void escolher(f);
        }}
        className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-dashed disabled:opacity-50 ${arrastando ? "border-blue-500 bg-blue-50" : "border-gray-300 bg-gray-50 hover:border-blue-400"} ${foco}`}>
        <LogoSistema sistema={sistema} tamanho={48} />
      </button>
      <div>
        <button type="button" disabled={processando} onClick={() => arquivo.current?.click()}
          className={`inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 ${foco}`}>
          <ImagePlus size={14} aria-hidden="true" />{processando ? t("sistema.enviando") : sistema.logo ? t("sistema.trocarLogo") : t("sistema.enviarLogo")}
        </button>
        <p id={`ajuda-logo-${sistema.id}`} className="mt-1 text-xs text-gray-500">{t("sistema.ouArraste")}</p>
      </div>
      {sistema.logo && (
        <button type="button" disabled={processando} onClick={() => { setErro(null); onChange(null); }} aria-label={`${t("sistema.removerLogoDe")} ${sistema.nome}`} title={t("sistema.removerLogo")}
          className={`inline-flex items-center gap-1 rounded-md text-xs text-gray-500 hover:text-red-600 disabled:opacity-50 ${foco}`}><X size={12} aria-hidden="true" />{t("sistema.removerLogo")}</button>
      )}
      {erro && <p role="alert" className="w-full text-xs text-red-600">{erro}</p>}
      <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" aria-label={`${t("sistema.logoDe")} ${sistema.nome}`} className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void escolher(f); }} />
    </div>
  );
}
