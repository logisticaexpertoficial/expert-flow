// Página inicial (v0.13.0). Server component: não carrega o editor nem grava nada no navegador.
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import icone from "./icon.png";
import AcoesHero from "@/components/landing/AcoesHero";
import PreviaHero from "@/components/landing/PreviaHero";
import RetornoLoginIA from "@/components/landing/RetornoLoginIA";
import { CartaoModelo, LinkGitHub, NavSecoes } from "@/components/landing/PartesTraduzidas";
import { T } from "@/components/IdiomaProvider";
import SeletorIdioma from "@/components/SeletorIdioma";
import { foco } from "@/lib/foco";
import { MODELOS } from "@/lib/modelos";
import { GITHUB, GUIAS, SITE } from "@/lib/site";
import { versaoApp } from "@/lib/versao";

const TITULO = "Expert Flow — processos Atual × Proposto, custos e relatório em PDF";
const DESCRICAO = "Mapeie processos Atual × Proposto, calcule custos reais e gere relatórios em PDF. Gratuito, sem cadastro e 100% no seu navegador.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: TITULO,
  description: DESCRICAO,
  alternates: { canonical: "/" },
  openGraph: {
    title: TITULO,
    description: DESCRICAO,
    url: "/",
    siteName: "Expert Flow",
    locale: "pt_BR",
    type: "website",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: TITULO }],
  },
  twitter: { card: "summary_large_image", title: TITULO, description: DESCRICAO, images: ["/og-image.png"] },
};

const BLOCOS = [
  ["landing.bloco1.titulo", "landing.bloco1.texto"],
  ["landing.bloco2.titulo", "landing.bloco2.texto"],
  ["landing.bloco3.titulo", "landing.bloco3.texto"],
  ["landing.bloco4.titulo", "landing.bloco4.texto"],
] as const;

const container = "mx-auto w-full max-w-6xl px-4 sm:px-6";
const botao = `inline-flex min-h-11 items-center justify-center rounded-md px-4 text-sm font-semibold ${foco}`;
const principal = `${botao} bg-blue-600 text-white shadow-sm hover:bg-blue-700`;
const linkTexto = `rounded-md text-gray-700 hover:text-gray-900 hover:underline ${foco}`;
const tituloSecao = "text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl";
const secao = "scroll-mt-28 md:scroll-mt-16 border-t border-gray-200 py-14 sm:py-20";

export default function PaginaInicial() {
  return (
    <div className="min-h-dvh bg-white">
      <RetornoLoginIA />
      <header className="sticky top-0 z-10 border-b border-gray-200 bg-white">
        <div className={`${container} grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 md:flex md:h-16 md:gap-x-4 lg:gap-x-6`}>
          <Link href="/" className={`mr-auto flex items-center gap-2.5 max-md:h-16 rounded-md text-base font-semibold text-gray-900 ${foco}`}>
            <Image src={icone} alt="" width={32} height={32} unoptimized className="rounded-md" />
            <span className="whitespace-nowrap">Expert Flow</span>
          </Link>
          {/* Abaixo de 768 px as âncoras e o idioma ocupam a segunda linha. São sempre duas linhas, que cabem no scroll-mt-28 das seções. */}
          <div className="flex items-center gap-2 max-md:order-last max-md:col-span-2 max-md:border-t max-md:border-gray-100 md:contents">
            <NavSecoes />
            <SeletorIdioma />
          </div>
          <LinkGitHub />
          <Link href="/app" prefetch={false} className={`${principal} whitespace-nowrap`}><T k="landing.abrirFerramenta" /></Link>
        </div>
      </header>

      <main id="conteudo-principal" tabIndex={-1}>
        <section aria-labelledby="titulo-hero" className={`${container} grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-2 lg:gap-12`}>
          <div className="min-w-0">
            <h1 id="titulo-hero" className="text-balance text-3xl font-semibold leading-tight tracking-tight text-gray-900 sm:text-4xl xl:text-[2.75rem] xl:leading-[1.15]">
              <T k="landing.h1.antes" />{" "}<span className="whitespace-nowrap"><T k="landing.h1.destaque" /></span><T k="landing.h1.depois" />
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-gray-600 sm:text-lg">
              <T k="landing.hero.texto" />
            </p>
            <AcoesHero />
          </div>
          <PreviaHero />
        </section>

        <section id="como-funciona" aria-labelledby="titulo-como" className={secao}>
          <div className={container}>
            <h2 id="titulo-como" className={tituloSecao}><T k="landing.como.titulo" /></h2>
            <ol className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {BLOCOS.map(([titulo, texto], i) => (
                <li key={titulo} className="border-t-2 border-gray-900 pt-4">
                  <span aria-hidden="true" className="text-sm font-semibold tabular-nums text-blue-700">0{i + 1}</span>
                  <h3 className="mt-2 text-base font-semibold text-gray-900"><T k={titulo} /></h3>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600"><T k={texto} /></p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="modelos" aria-labelledby="titulo-modelos" className={`${secao} bg-gray-50`}>
          <div className={container}>
            <h2 id="titulo-modelos" className={tituloSecao}><T k="landing.modelos.titulo" /></h2>
            <p className="mt-3 text-sm text-gray-600"><T k="landing.modelos.texto" /></p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {MODELOS.map((m) => (
                <li key={m.id}>
                  <Link href={`/app?modelo=${m.id}`} prefetch={false} data-testid={`landing-modelo-${m.id}`} className={`group flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 hover:border-blue-600 hover:shadow-sm ${foco}`}>
                    <CartaoModelo id={m.id} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="privacidade" aria-labelledby="titulo-privacidade" className={secao}>
          <div className={`${container} grid gap-4 lg:grid-cols-2 lg:gap-12`}>
            <h2 id="titulo-privacidade" className={tituloSecao}><T k="landing.privacidade.titulo" /></h2>
            <div className="space-y-3 text-base leading-relaxed text-gray-600">
              <p><T k="landing.privacidade.p1" /></p>
              <p><T k="landing.privacidade.p2" /></p>
            </div>
          </div>
        </section>

        <section aria-labelledby="titulo-final" className={`${secao} bg-gray-50 text-center`}>
          <div className={container}>
            <h2 id="titulo-final" className={tituloSecao}><T k="landing.final.titulo" /></h2>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/app" prefetch={false} className={principal}><T k="landing.final.abrir" /></Link>
              <Link href="/app?novo=1" prefetch={false} className={`${botao} border border-gray-300 bg-white text-gray-900 hover:bg-gray-100`}><T k="landing.comecarZero" /></Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-gray-200 py-8 text-sm">
        <div className={`${container} flex flex-wrap items-center gap-x-6 gap-y-2 text-gray-600`}>
          <span className="mr-auto">Expert Flow · v{versaoApp} · <T k="landing.rodape.por" /></span>
          <a href={GUIAS} target="_blank" rel="noreferrer" className={linkTexto}><T k="landing.rodape.guias" /></a>
          <a href={`${GITHUB}/blob/main/README.md#licen%C3%A7a`} target="_blank" rel="noreferrer" className={linkTexto}><T k="landing.rodape.licenca" /></a>
          <a href={GITHUB} target="_blank" rel="noreferrer" className={linkTexto}>GitHub</a>
        </div>
      </footer>
    </div>
  );
}
