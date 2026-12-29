"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import { criarPacote, LIMITE_LINK_RECOMENDADO, linkCompartilhamento, nomeArquivoCompartilhamento } from "@/lib/compartilhar";
import { baixarJSON } from "@/lib/download";
import { useRegistros } from "@/lib/registros";
import type { Cliente, Fluxo } from "@/lib/tipos";
import { useDevolverFoco } from "./useDevolverFoco";
import { useI18n } from "./IdiomaProvider";

/** Um único botão "Entregar" (mantém ≤ 8 controles persistentes): relatório/PDF, link só-leitura (dados no #) ou arquivo .obp. */
export default function CompartilharDialog({ cliente, fluxo, fechar }: { cliente: Cliente; fluxo: Fluxo; fechar: () => void }) {
  const { t, idioma } = useI18n();
  const aberto = true;
  const [link, setLink] = useState<string | null>(null);
  const [linkLeve, setLinkLeve] = useState<string | null>(null);
  // Padrão seguro: sem valores em R$. "completo" só por escolha explícita (uso com o cliente final).
  const [semCustos, setSemCustos] = useState(true);
  const marca = useRegistros((s) => s.marca);
  const carregarRegistros = useRegistros((s) => s.carregar);
  const [copiado, setCopiado] = useState<"sim" | "falhou" | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const janela = useRef<HTMLDivElement>(null);
  // Teclado: o foco entra na caixa ao abrir e volta ao botão "Entregar" ao fechar.
  useDevolverFoco();
  useEffect(() => { janela.current?.focus({ preventScroll: true }); }, []);

  useEffect(() => {
    if (!aberto) return;
    let vivo = true;
    setLink(null);
    setLinkLeve(null);
    setCopiado(null);
    void (async () => {
      await carregarRegistros();
      const consultor = useRegistros.getState().marca;
      const completo = await linkCompartilhamento(window.location.origin, criarPacote(cliente, fluxo.id, { consultor, semCustos }));
      if (!vivo) return;
      setLink(completo);
      if (completo.length > LIMITE_LINK_RECOMENDADO) {
        const leve = await linkCompartilhamento(window.location.origin, criarPacote(cliente, fluxo.id, { consultor, leve: true, semCustos }));
        if (vivo) setLinkLeve(leve);
      }
    })();
    const fora = (e: PointerEvent) => {
      if (caixa.current && !caixa.current.parentElement?.contains(e.target as Node)) fechar();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      vivo = false;
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto, cliente, fluxo.id, semCustos, carregarRegistros, fechar]);

  const [copiadoQual, setCopiadoQual] = useState<"completo" | "leve">("completo");
  async function copiar(qual: "completo" | "leve" = "completo") {
    const alvo = qual === "leve" ? linkLeve : link;
    if (!alvo) return;
    setCopiadoQual(qual);
    try {
      await navigator.clipboard.writeText(alvo);
      setCopiado("sim");
    } catch {
      setCopiado("falhou");
    }
  }
  const longo = !!link && link.length > LIMITE_LINK_RECOMENDADO;
  const leveCabe = !!linkLeve && linkLeve.length <= LIMITE_LINK_RECOMENDADO;
  const baixar = () => baixarJSON(nomeArquivoCompartilhamento(fluxo), criarPacote(cliente, fluxo.id, { consultor: marca, semCustos }));
  const mil = (l: string) => t("entregar.milCaracteres", { n: (l.length / 1000).toLocaleString(idioma === "en" ? "en-US" : "pt-BR", { maximumFractionDigits: 1 }) });

  // Base + variante separadas: juntar bg-white com bg-blue-600 na mesma classe deixava o botão principal branco.
  const base = "rounded-md border px-2 py-2 text-sm disabled:opacity-50";
  const acao = `${base} border-gray-300 bg-white text-gray-800 hover:bg-gray-50`;
  const primario = `${base} border-blue-600 bg-blue-600 font-medium text-white hover:bg-blue-700`;
  return (
    <div className="relative" ref={caixa}>
      {aberto && (
        <div ref={janela} tabIndex={-1} role="dialog" aria-label={t("entregar.titulo")} className="outline-none absolute right-0 top-full z-50 mt-2 w-80 rounded-lg border bg-white p-4 text-sm shadow-lg max-sm:fixed max-sm:inset-x-2 max-sm:top-24 max-sm:max-h-[calc(100dvh-7rem)] max-sm:w-auto max-sm:overflow-y-auto">
          <div className="font-semibold text-gray-900">{t("entregar.relatorio")}</div>
          <p className="mt-1 text-xs leading-relaxed text-gray-600">{t("entregar.relatorioTexto", { sumario: fluxo.proposto ? t("comum.atualXProposto") : t("entregar.doAtual") })}</p>
          <Link
            href={`/relatorio?cliente=${encodeURIComponent(cliente.id)}&fluxo=${encodeURIComponent(fluxo.id)}`}
            aria-label={t("entregar.relatorioCliente")}
            className={`${acao} mt-2 inline-flex items-center gap-1.5`}
          >
            <FileText size={14} aria-hidden="true" /> {t("entregar.abrirRelatorio")}
          </Link>
          <div className="mt-4 border-t pt-3 font-semibold text-gray-900">{t("entregar.soLeitura")}</div>
          <p className="mt-1 text-xs leading-relaxed text-gray-600">
            {t("entregar.soLeituraTexto")}
          </p>
          <fieldset className="mt-2 space-y-1.5 text-xs text-gray-800">
            <legend className="sr-only">{t("entregar.incluir")}</legend>
            <label className="flex items-start gap-2">
              <input type="radio" name="modo-compartilhar" checked={semCustos} onChange={() => setSemCustos(true)} data-testid="modo-sem-custos" className="mt-0.5" />
              <span><strong>{t("entregar.semValores")}</strong> {t("entregar.semValoresTexto")}</span>
            </label>
            <label className="flex items-start gap-2">
              <input type="radio" name="modo-compartilhar" checked={!semCustos} onChange={() => setSemCustos(false)} data-testid="modo-completo" className="mt-0.5" />
              <span><strong>{t("entregar.comValores")}</strong>{t("entregar.comValoresTexto")}</span>
            </label>
            {semCustos && <p className="text-micro text-gray-500">{t("entregar.premissas")}</p>}
          </fieldset>
          {longo ? (
            <div data-testid="compartilhar-longo" className="mt-3">
              <p className="rounded-md bg-amber-50 px-2 py-1.5 text-xs leading-relaxed text-amber-900">
                {t("entregar.grande", { tamanho: mil(link!) })} <strong>{t("entregar.arquivoObp")}</strong> {t("entregar.grandeFim")}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 text-center [&>:last-child:nth-child(odd)]:col-span-2">
                <button onClick={baixar} className={primario}>{t("entregar.baixar")}</button>
                {leveCabe && (
                  <button onClick={() => copiar("leve")} data-testid="copiar-link-leve" className={acao}>
                    {copiado === "sim" && copiadoQual === "leve" ? t("entregar.leveCopiado") : t("entregar.copiarLeve")}
                  </button>
                )}
                <button onClick={() => copiar("completo")} className={acao}>
                  {copiado === "sim" && copiadoQual === "completo" ? t("entregar.copiado") : t("entregar.copiarCompleto")}
                </button>
                <a href={link ?? undefined} target="_blank" rel="noreferrer" data-testid="abrir-compartilhado" className={acao}>
                  {t("entregar.previa")}
                </a>
              </div>
              {linkLeve && (
                <p className="mt-2 text-xs text-gray-500">
                  {leveCabe ? t("entregar.leveNota", { tamanho: mil(linkLeve) }) : t("entregar.leveGrande", { tamanho: mil(linkLeve) })}
                </p>
              )}
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2 text-center [&>:first-child]:col-span-2">
              <button onClick={() => copiar("completo")} disabled={!link} className={primario}>
                {copiado === "sim" ? t("entregar.copiado") : t("entregar.copiar")}
              </button>
              <a href={link ?? undefined} target="_blank" rel="noreferrer" aria-disabled={!link} data-testid="abrir-compartilhado" className={acao}>
                {t("entregar.previa")}
              </a>
              <button onClick={baixar} className={acao}>
                {t("entregar.baixar")}
              </button>
            </div>
          )}
          {copiado === "falhou" && (copiadoQual === "leve" ? linkLeve : link) && (
            <textarea readOnly value={(copiadoQual === "leve" ? linkLeve : link) ?? ""} rows={3} aria-label={t("entregar.linkParaCopiar")} className="mt-2 w-full rounded-md border px-2 py-1 text-xs" onFocus={(e) => e.currentTarget.select()} />
          )}
        </div>
      )}
    </div>
  );
}
