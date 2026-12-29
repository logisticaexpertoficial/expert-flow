// Página inicial (v0.13.0). Server component: não carrega o editor nem grava nada no navegador.
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Github } from "lucide-react";
import icone from "./icon.png";
import AcoesHero from "@/components/landing/AcoesHero";
import PreviaHero from "@/components/landing/PreviaHero";
import RetornoLoginIA from "@/components/landing/RetornoLoginIA";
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

const ANCORAS = [
  ["#como-funciona", "Como funciona"],
  ["#modelos", "Modelos"],
  ["#privacidade", "Privacidade"],
];
const BLOCOS = [
  ["Atual × Proposto lado a lado", "Desenhe fases, atividades, decisões, cargos e sistemas sem software pesado."],
  ["Horas, custos e retorno automáticos", "Veja quanto cada atividade custa por mês, onde está o gargalo e a economia do proposto. Quando o foco é só operacional, os valores podem ficar ocultos."],
  ["Relatório executivo em PDF e link pronto", "Entregue um PDF diagramado ou uma visualização limpa, compartilhada com clientes e diretoria."],
  ["100% local, grátis e de código aberto (MIT ou Apache 2.0)", "Nenhum dado sai do navegador. Para usar IA nas sugestões, conecte sua própria chave OpenRouter."],
];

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
        <div className={`${container} grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 md:flex md:h-16 md:gap-x-6`}>
          <Link href="/" className={`mr-auto flex items-center gap-2.5 max-md:h-16 rounded-md text-base font-semibold text-gray-900 ${foco}`}>
            <Image src={icone} alt="" width={32} height={32} unoptimized className="rounded-md" />
            <span className="whitespace-nowrap">Expert Flow</span>
          </Link>
          {/* Abaixo de 768 px as âncoras ocupam a segunda linha. São sempre duas linhas, que cabem no scroll-mt-28 das seções. */}
          <nav aria-label="Seções da página" className="flex gap-6 text-sm max-md:order-last max-md:col-span-2 max-md:justify-between max-md:border-t max-md:border-gray-100">
            {ANCORAS.map(([href, texto]) => <a key={href} href={href} className={`${linkTexto} max-md:inline-flex max-md:min-h-11 max-md:items-center`}>{texto}</a>)}
          </nav>
          <a href={GITHUB} target="_blank" rel="noreferrer" aria-label="Código no GitHub" className={`hidden h-11 w-11 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 md:flex ${foco}`}>
            <Github size={18} aria-hidden="true" />
          </a>
          <Link href="/app" prefetch={false} className={`${principal} whitespace-nowrap`}>Abrir ferramenta</Link>
        </div>
      </header>

      <main id="conteudo-principal" tabIndex={-1}>
        <section aria-labelledby="titulo-hero" className={`${container} grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-2 lg:gap-12`}>
          <div className="min-w-0">
            <h1 id="titulo-hero" className="text-balance text-3xl font-semibold leading-tight tracking-tight text-gray-900 sm:text-4xl xl:text-[2.75rem] xl:leading-[1.15]">
              Mapeie processos <span className="whitespace-nowrap">Atual × Proposto</span>, calcule custos reais e gere relatórios em PDF.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-gray-600 sm:text-lg">
              Nasceu na logística, mas funciona para qualquer processo com pessoas, sistemas e custos. 100% no seu navegador, gratuito e sem cadastro.
            </p>
            <AcoesHero />
          </div>
          <PreviaHero />
        </section>

        <section id="como-funciona" aria-labelledby="titulo-como" className={secao}>
          <div className={container}>
            <h2 id="titulo-como" className={tituloSecao}>O que você faz em minutos</h2>
            <ol className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {BLOCOS.map(([titulo, texto], i) => (
                <li key={titulo} className="border-t-2 border-gray-900 pt-4">
                  <span aria-hidden="true" className="text-sm font-semibold tabular-nums text-blue-700">0{i + 1}</span>
                  <h3 className="mt-2 text-base font-semibold text-gray-900">{titulo}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">{texto}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="modelos" aria-labelledby="titulo-modelos" className={`${secao} bg-gray-50`}>
          <div className={container}>
            <h2 id="titulo-modelos" className={tituloSecao}>Escolha um modelo pronto para testar</h2>
            <p className="mt-3 text-sm text-gray-600">Cada modelo abre como um cliente novo, com valores de exemplo. O que você já salvou não muda.</p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {MODELOS.map((m) => (
                <li key={m.id}>
                  <Link href={`/app?modelo=${m.id}`} prefetch={false} data-testid={`landing-modelo-${m.id}`} className={`group flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 hover:border-blue-600 hover:shadow-sm ${foco}`}>
                    <span className="text-xs font-medium text-gray-600">{m.frente ?? m.area}</span>
                    <span className="mt-1 text-destaque font-semibold text-gray-900">{m.nome}</span>
                    <span className="mt-2 text-sm leading-relaxed text-gray-600">{m.descricao}</span>
                    <span className="mt-auto flex items-center gap-1 pt-4 text-sm font-medium text-blue-700">
                      Abrir modelo <ArrowRight size={14} aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="privacidade" aria-labelledby="titulo-privacidade" className={secao}>
          <div className={`${container} grid gap-4 lg:grid-cols-2 lg:gap-12`}>
            <h2 id="titulo-privacidade" className={tituloSecao}>Seus dados ficam com você</h2>
            <div className="space-y-3 text-base leading-relaxed text-gray-600">
              <p>Não há servidor nem login: clientes, fluxos e custos são gravados apenas neste navegador. Exporte um backup de tempos em tempos.</p>
              <p>A única exceção é opcional: ao conectar a IA com a sua chave OpenRouter, o texto que você confirmar é enviado para lá.</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="titulo-final" className={`${secao} bg-gray-50 text-center`}>
          <div className={container}>
            <h2 id="titulo-final" className={tituloSecao}>Pronto para mapear seu primeiro processo?</h2>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/app" prefetch={false} className={principal}>Abrir o Expert Flow</Link>
              <Link href="/app?novo=1" prefetch={false} className={`${botao} border border-gray-300 bg-white text-gray-900 hover:bg-gray-100`}>Começar do zero</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-gray-200 py-8 text-sm">
        <div className={`${container} flex flex-wrap items-center gap-x-6 gap-y-2 text-gray-600`}>
          <span className="mr-auto">Expert Flow · v{versaoApp} · por LogisticaExpert</span>
          <a href={GUIAS} target="_blank" rel="noreferrer" className={linkTexto}>Guias de uso</a>
          <a href={`${GITHUB}/blob/main/README.md#licen%C3%A7a`} target="_blank" rel="noreferrer" className={linkTexto}>Licença MIT ou Apache 2.0</a>
          <a href={GITHUB} target="_blank" rel="noreferrer" className={linkTexto}>GitHub</a>
        </div>
      </footer>
    </div>
  );
}
