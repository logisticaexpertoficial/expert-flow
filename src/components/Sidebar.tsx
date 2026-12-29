"use client";
import { foco } from "@/lib/foco";
import { carregarModelos } from "./DialogosSobDemanda";

import { useEffect, useRef } from "react";
import { HelpCircle, LayoutTemplate, X } from "lucide-react";
import { useDevolverFoco } from "./useDevolverFoco";
import { ICONE_CADASTRO as ICONE } from "./AtalhosCadastro";
import { ehCelular, usePreferencias } from "@/lib/preferencias";
import { estadoSetup } from "@/lib/setup";
import { CADASTROS, contagemCadastro, type Cadastro, useBlueprint, useClienteAtual } from "@/lib/store";
import ListaFluxos from "./ListaFluxos";
import MenuMais from "./MenuMais";
import SeletorCliente from "./SeletorCliente";
import { versaoApp } from "@/lib/versao";
import Link from "next/link";
import MarcaConsultor from "./MarcaConsultor";
import { useRegistros } from "@/lib/registros";
import { useI18n } from "./IdiomaProvider";
import SeletorIdioma from "./SeletorIdioma";


/**
 * Navegação única e retrátil ([): cliente (seletor) → cadastros → fluxos. Nada aqui troca a tela:
 * fluxos abrem no canvas e cadastros abrem num painel lateral sobre o canvas.
 */
export default function Sidebar({ onboardingVisivel = false }: { onboardingVisivel?: boolean }) {
  const { t } = useI18n();
  const marca = useRegistros((s) => s.marca);
  const carregarMarca = useRegistros((s) => s.carregar);
  useEffect(() => { void carregarMarca(); }, [carregarMarca]);
  const cliente = useClienteAtual();
  const cadastro = useBlueprint((s) => s.cadastro);
  const selecionar = useBlueprint((s) => s.selecionar);
  const abrirModelos = usePreferencias((x) => x.abrirModelos);
  const abrirAjuda = usePreferencias((x) => x.abrirAjuda);
  const menuGeral = useRef<HTMLDivElement>(null);
  const definirLayout = usePreferencias((x) => x.definir);
  /** No celular a navegação é sobreposta: some ao abrir um cadastro para o painel ocupar a tela. */
  const abrirCadastro = (c: Cadastro | null) => {
    selecionar({ cadastro: c });
    if (c && ehCelular()) definirLayout({ nav: false });
  };
  /** v0.6.1 — Celular: Esc, toque fora (fundo) ou X fecham; abrir Modelos/fluxo também fecha. */
  const fecharNoCelular = () => {
    if (ehCelular()) definirLayout({ nav: false });
  };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !ehCelular()) return;
      if (document.querySelector("[role=dialog], [aria-modal=true]")) return;
      definirLayout({ nav: false });
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [definirLayout]);
  const fecharNav = useRef<HTMLButtonElement>(null);
  useDevolverFoco();
  useEffect(() => {
    if (ehCelular()) fecharNav.current?.focus({ preventScroll: true });
  }, []);
  const setup = cliente ? estadoSetup(cliente) : null;
  const contagem = (c: Cadastro) => (cliente ? contagemCadastro(cliente, c) : 0);

  return (
    <>
    <div
      aria-hidden="true"
      data-testid="nav-fundo"
      onClick={() => definirLayout({ nav: false })}
      className="fixed inset-0 z-30 bg-black/30 sm:hidden print:hidden"
    />
    <aside
      aria-label={t("sidebar.navegacao")}
      className="relative z-40 flex w-60 shrink-0 flex-col border-r bg-gray-50/60 print:hidden max-sm:fixed max-sm:inset-y-0 max-sm:left-0 max-sm:w-[min(18rem,85vw)] max-sm:overflow-y-auto max-sm:bg-white max-sm:shadow-2xl"
    >
      <div className="border-b px-2 py-2">
        {/* Topo da navegação: marca do consultor à esquerda; no celular o X de fechar fica na mesma linha. */}
        <div className="mb-2 flex items-center justify-between px-2 pt-1">
          <MarcaConsultor marca={marca} />
          {/* No celular com cliente, a ajuda fica no "Mais ações" do topo (MenuCelular). */}
          <div ref={menuGeral} className={`ml-auto ${cliente ? "max-sm:hidden" : ""}`}>
            <MenuMais
              rotulo={t("comum.maisAcoes")}
              testId="menu-geral"
              classeBotao="flex items-center justify-center rounded-md p-1.5 text-gray-600 hover:bg-gray-100 hover:text-gray-900 max-sm:h-11 max-sm:w-11"
              itens={[{
                rotulo: t("comum.ajudaGuias"),
                icone: HelpCircle,
                onClick: () => {
                  // O item some com o menu: o foco volta ao botão "Mais ações" quando a ajuda fechar.
                  menuGeral.current?.querySelector("button")?.focus();
                  abrirAjuda(true);
                },
              }]}
            />
          </div>
          <button
            ref={fecharNav}
            onClick={() => definirLayout({ nav: false })}
            aria-label={t("sidebar.fecharNav")}
            className={`rounded-md p-2 text-gray-600 hover:bg-gray-100 sm:hidden ${foco}`}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <SeletorCliente />
        {setup?.abaPendente && !onboardingVisivel && (
          <button
            onClick={() => abrirCadastro(setup.abaPendente)}
            data-abre-cadastro
            title={setup.abaPendente === "gente" ? t("sidebar.cadastrarCargos") : t("sidebar.cadastrarSistemas")}
            className={`ml-2 mt-0.5 rounded-md text-micro text-blue-600 hover:underline ${foco}`}
          >
            {t("sidebar.completarCadastro")}
          </button>
        )}
      </div>

      {cliente && (
        <>
          <nav aria-label={t("sidebar.secoesCliente")} className="max-sm:hidden space-y-0.5 border-b px-2 py-2">
            {CADASTROS.map((c) => {
              const Icone = ICONE[c.id];
              const ativo = cadastro === c.id;
              return (
                <button
                  key={c.id}
                  data-abre-cadastro
                  onClick={() => abrirCadastro(ativo ? null : c.id)}
                  aria-label={c.label}
                  aria-pressed={ativo}
                  title={t(ativo ? "sidebar.fecharAoLado" : "sidebar.abrirAoLado", { nome: c.label })}
                  className={`flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-sm ${foco} ${ativo ? "bg-blue-50 font-medium text-blue-700" : "text-gray-700 hover:bg-gray-100"}`}
                >
                  <Icone size={15} aria-hidden="true" className={ativo ? "text-blue-600" : "text-gray-500"} />
                  <span className="flex-1 text-left">{c.label}</span>
                  <span aria-hidden="true" className="text-xs tabular-nums text-gray-500">{contagem(c.id)}</span>
                </button>
              );
            })}
          </nav>
          <ListaFluxos />
        </>
      )}
      {!cliente && <div className="flex-1" />}

      <div className="border-t px-2 py-2">
        <button onMouseEnter={() => { void carregarModelos(); }} onFocus={() => { void carregarModelos(); }}
          onClick={() => {
            fecharNoCelular();
            abrirModelos(true);
          }}
          title={t("sidebar.modelosTitulo")}
          className={`flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-100 ${foco}`}
        >
          <LayoutTemplate size={15} aria-hidden="true" className="text-gray-500" /> {t("sidebar.modelos")}
        </button>
        <SeletorIdioma className="mx-2 mt-1" />
        <p className="px-2 pt-1 text-micro text-gray-600"><Link href="/" title={t("sidebar.irInicio")} className={`rounded-md hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center ${foco}`}>Expert Flow</Link> · v{versaoApp} · {t("sidebar.localidade")}</p>
      </div>
    </aside>
    </>
  );
}
