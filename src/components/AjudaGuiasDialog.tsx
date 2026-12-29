"use client";

import { Fragment, useEffect, useRef, useState, type KeyboardEvent as TeclaReact } from "react";
import { ExternalLink, X } from "lucide-react";
import { foco } from "@/lib/foco";
import { usePreferencias } from "@/lib/preferencias";
import { GITHUB, GUIAS } from "@/lib/site";
import type { Chave } from "@/lib/i18n";
import { useFocoNoModal } from "./useFocoNoModal";
import { useI18n } from "./IdiomaProvider";
import TextoRico from "./TextoRico";

type Secao = {
  id: string;
  titulo: Chave;
  /** Arquivo em docs/guias. */
  guia?: string;
  /** "lista": termo e explicação; "passos": lista numerada; "atalhos": tabela de teclas. */
  tipo: "lista" | "passos" | "atalhos";
  itens: [Chave, Chave][];
};

/** Cada linha: o que faz e as combinações equivalentes. No Mac, Cmd vale no lugar de Ctrl. */
const ATALHOS: [Chave, string[][]][] = [
  ["ajuda.atalho.buscar", [["Ctrl", "K"]]],
  ["comum.desfazer", [["Ctrl", "Z"]]],
  ["comum.refazer", [["Ctrl", "Shift", "Z"], ["Ctrl", "Y"]]],
  ["ajuda.atalho.copiar", [["Ctrl", "C"], ["Ctrl", "V"], ["Ctrl", "D"]]],
  ["ajuda.atalho.excluir", [["Delete"], ["Backspace"]]],
  ["ajuda.atalho.selecionar", [["Ctrl", "A"]]],
  ["ajuda.atalho.conectar", [["C"]]],
  ["ajuda.atalho.mover", [["ajuda.tecla.espaco", "ajuda.tecla.arrastar"]]],
  ["ajuda.atalho.navegacao", [["["]]],
  ["ajuda.atalho.painel", [["]"]]],
  ["ajuda.atalho.cancelar", [["Esc"]]],
];

const SECOES: Secao[] = [
  {
    id: "visao-geral", titulo: "ajuda.visao", guia: "visao-geral.md", tipo: "lista",
    itens: [
      ["ajuda.visao.oQueE", "ajuda.visao.oQueETexto"],
      ["ajuda.visao.organiza", "ajuda.visao.organizaTexto"],
      ["comum.atualXProposto", "ajuda.visao.cenariosTexto"],
      ["ajuda.visao.dados", "ajuda.visao.dadosTexto"],
    ],
  },
  {
    id: "primeiros-passos", titulo: "ajuda.passos", guia: "primeiros-passos.md", tipo: "passos",
    itens: [
      ["ajuda.passos.modelo", "ajuda.passos.modeloTexto"],
      ["ajuda.passos.cadastro", "ajuda.passos.cadastroTexto"],
      ["ajuda.passos.atual", "ajuda.passos.atualTexto"],
      ["ajuda.passos.proposto", "ajuda.passos.propostoTexto"],
      ["ajuda.passos.compare", "ajuda.passos.compareTexto"],
    ],
  },
  {
    id: "backup", titulo: "ajuda.backup", guia: "backup-e-dados.md", tipo: "lista",
    itens: [
      ["ajuda.backup.exportar", "ajuda.backup.exportarTexto"],
      ["ajuda.backup.restaurar", "ajuda.backup.restaurarTexto"],
      ["ajuda.backup.quando", "ajuda.backup.quandoTexto"],
      ["ajuda.backup.outro", "ajuda.backup.outroTexto"],
    ],
  },
  {
    id: "relatorio", titulo: "ajuda.relatorio", guia: "relatorio-e-compartilhamento.md", tipo: "lista",
    itens: [
      ["ajuda.relatorio.pdf", "ajuda.relatorio.pdfTexto"],
      ["ajuda.relatorio.modelos", "ajuda.relatorio.modelosTexto"],
      ["ajuda.relatorio.link", "ajuda.relatorio.linkTexto"],
      ["ajuda.relatorio.valores", "ajuda.relatorio.valoresTexto"],
      ["ajuda.relatorio.obp", "ajuda.relatorio.obpTexto"],
    ],
  },
  {
    id: "problemas", titulo: "ajuda.problemas", guia: "solucao-de-problemas.md", tipo: "lista",
    itens: [
      ["ajuda.problemas.sumiu", "ajuda.problemas.sumiuTexto"],
      ["ajuda.problemas.outraAba", "ajuda.problemas.outraAbaTexto"],
      ["ajuda.problemas.cortado", "ajuda.problemas.cortadoTexto"],
      ["ajuda.problemas.naoAbre", "ajuda.problemas.naoAbreTexto"],
      ["ajuda.problemas.totalBaixo", "ajuda.problemas.totalBaixoTexto"],
      ["ajuda.problemas.ia", "ajuda.problemas.iaTexto"],
    ],
  },
  { id: "atalhos", titulo: "ajuda.atalhos", tipo: "atalhos", itens: [] },
];

/** Ajuda dentro do app: resumo em seis abas, com atalho para o guia completo. No celular, folha inferior. */
export default function AjudaGuiasDialog() {
  const { t } = useI18n();
  const abrirAjuda = usePreferencias((s) => s.abrirAjuda);
  const [ativa, setAtiva] = useState(SECOES[0].id);
  const caixa = useRef<HTMLDivElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const abaInicial = useRef<HTMLButtonElement>(null);
  const secao = SECOES.find((s) => s.id === ativa)!;
  useFocoNoModal(caixa, true, abaInicial);
  useEffect(() => {
    // Na captura: o mesmo Esc não fecha também a navegação ou um painel que esteja por baixo.
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      abrirAjuda(false);
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [abrirAjuda]);
  useEffect(() => { painel.current?.scrollTo(0, 0); }, [ativa]);

  const navegar = (e: TeclaReact) => {
    const i = SECOES.findIndex((s) => s.id === ativa);
    const n = SECOES.length;
    const destino = { ArrowDown: (i + 1) % n, ArrowRight: (i + 1) % n, ArrowUp: (i - 1 + n) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    setAtiva(SECOES[destino].id);
    document.getElementById(`aba-ajuda-${SECOES[destino].id}`)?.focus();
  };
  const tecla = (nome: string) => (nome === "ajuda.tecla.espaco" || nome === "ajuda.tecla.arrastar" ? t(nome) : nome);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 max-sm:items-end max-sm:p-0" onClick={(e) => e.target === e.currentTarget && abrirAjuda(false)}>
      {/* "nokey": Delete e Backspace aqui dentro não excluem a seleção do desenho. */}
      <div ref={caixa} role="dialog" aria-modal="true" aria-labelledby="titulo-ajuda" tabIndex={-1} data-testid="ajuda-guias"
        onKeyDown={(e) => e.key !== "Tab" && e.stopPropagation()}
        className="nokey flex h-[min(36rem,90dvh)] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl outline-none max-sm:h-[90dvh] max-sm:rounded-b-none">
        <div className="flex shrink-0 items-center border-b py-2 pl-5 pr-3">
          <h2 id="titulo-ajuda" className="mr-auto text-lg font-semibold text-gray-900">{t("comum.ajudaGuias")}</h2>
          <button type="button" onClick={() => abrirAjuda(false)} aria-label={t("comum.fechar")} className={`flex h-9 w-9 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 max-sm:h-11 max-sm:w-11 ${foco}`}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 max-sm:flex-col">
          <div role="tablist" aria-label={t("ajuda.secoes")} aria-orientation="vertical" onKeyDown={navegar}
            className="shrink-0 border-gray-200 p-2 max-sm:grid max-sm:grid-cols-2 max-sm:gap-1 max-sm:border-b sm:w-56 sm:space-y-0.5 sm:border-r">
            {SECOES.map((s, i) => (
              <button key={s.id} ref={i === 0 ? abaInicial : undefined} type="button" role="tab" id={`aba-ajuda-${s.id}`} aria-selected={s.id === ativa} aria-controls="painel-ajuda"
                tabIndex={s.id === ativa ? 0 : -1} onClick={() => setAtiva(s.id)}
                className={`w-full rounded-md px-3 py-2 text-left text-sm max-sm:min-h-11 max-sm:px-2 max-sm:py-1 ${foco} ${s.id === ativa ? "bg-blue-50 font-medium text-blue-700" : "text-gray-700 hover:bg-gray-100"}`}>
                {t(s.titulo)}
              </button>
            ))}
          </div>
          <div ref={painel} role="tabpanel" id="painel-ajuda" aria-labelledby={`aba-ajuda-${ativa}`} tabIndex={0}
            className={`min-h-0 min-w-0 flex-1 overflow-y-auto p-5 text-sm leading-relaxed text-gray-700 max-sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))] focus-visible:ring-inset ${foco}`}>
            <h3 className="mb-4 text-base font-semibold text-gray-900">{t(secao.titulo)}</h3>
            {secao.tipo === "lista" && (
              <dl className="space-y-3">
                {secao.itens.map(([termo, texto]) => (
                  <div key={termo}>
                    <dt className="font-medium text-gray-900">{t(termo)}</dt>
                    <dd className="mt-0.5"><TextoRico texto={t(texto)} /></dd>
                  </div>
                ))}
              </dl>
            )}
            {secao.tipo === "passos" && (
              <ol className="space-y-3">
                {secao.itens.map(([termo, texto], i) => (
                  <li key={termo} className="flex gap-3">
                    <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-semibold text-blue-700">{i + 1}</span>
                    <span><strong className="font-medium text-gray-900">{t(termo)}.</strong> <TextoRico texto={t(texto)} /></span>
                  </li>
                ))}
              </ol>
            )}
            {secao.tipo === "atalhos" && (
              <>
                <dl className="divide-y divide-gray-200">
                  {ATALHOS.map(([acao, combinacoes]) => (
                    <div key={acao} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5 first:pt-0">
                      <dt>{t(acao)}</dt>
                      <dd className="flex flex-wrap items-center gap-1.5">
                        {combinacoes.map((teclas, i) => (
                          <Fragment key={teclas.join()}>
                            {i > 0 && <span className="text-xs text-gray-600">{t("ajuda.ou")}</span>}
                            <span className="flex items-center gap-1">
                              {teclas.map((k) => <kbd key={k} className="rounded-md border border-gray-300 bg-gray-50 px-1.5 py-0.5 text-xs text-gray-800">{tecla(k)}</kbd>)}
                            </span>
                          </Fragment>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-xs text-gray-600">{t("ajuda.mac")}</p>
              </>
            )}
            <a href={secao.guia ? `${GITHUB}/blob/main/docs/guias/${secao.guia}` : GUIAS} target="_blank" rel="noreferrer"
              className={`mt-5 inline-flex items-center gap-1.5 rounded-md font-medium text-blue-700 hover:underline max-sm:min-h-11 ${foco}`}>
              {secao.guia ? t("ajuda.lerGuia") : t("ajuda.verGuias")} <ExternalLink size={14} aria-hidden="true" />
              <span className="sr-only">{t("ajuda.novaAba")}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
