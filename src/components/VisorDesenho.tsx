"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { foco } from "@/lib/foco";
import { deslocamentoAoAmpliar, inicioNaTela, limitarZoom } from "@/lib/zoom";

export const Compartilhado = createContext(false);
const origem = { x: 0, y: 0 };
/** Deslocamento por seta (px na tela); com Shift, o passo maior. */
const PASSO = 40;
const PASSO_MAIOR = 160;
/** Como na rolagem: a seta aponta para o lado do desenho que se quer ver. */
const SETAS: Record<string, readonly [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
/** Tamanho (px na tela) que o título dos cards precisa ter quando o desenho abre no celular. */
const TITULO_LEGIVEL = 9.2;
const ehEstreita = () => window.matchMedia("(max-width: 640px)").matches;

/**
 * Celular: se o desenho inteiro deixaria os títulos ilegíveis, o zoom (e o deslocamento) para abrir no começo
 * do fluxo, na altura do evento de início. `null` = o desenho inteiro já se lê.
 */
function aberturaLegivel(svg: SVGSVGElement, largura: number) {
  const vb = svg.viewBox.baseVal;
  const unidade = largura / vb.width;
  const fontes = [...svg.querySelectorAll("g[data-forma=etapa] > text:first-of-type, g[data-forma=subprocesso] > text:first-of-type")]
    .map((t) => Number(t.getAttribute("font-size"))).filter((f) => f > 0);
  const necessario = Math.ceil((TITULO_LEGIVEL / (Math.min(...fontes) * unidade)) * 4) * 25;
  if (!fontes.length || !(unidade > 0) || necessario <= 100) return null;
  const zoom = limitarZoom(necessario);
  const escala = zoom / 100;
  const altura = vb.height * unidade;
  const visor = alturaVisor(altura, zoom);
  const inicio = svg.querySelector("g[data-forma=inicio]")?.getAttribute("transform")?.match(/[\d.]+/g);
  const sobra = Math.max(0, (altura * escala - visor) / 2);
  // Começa no evento de início (com folga para o nome dele), sem a faixa vazia do nome da fase.
  const esquerda = inicio ? Math.max(0, Number(inicio[0]) - 30) * unidade : 0;
  const desvio = inicio ? ((Number(inicio[1]) + 28) * unidade - altura / 2) * escala : -sobra;
  // O zoom parte do centro do visor: o deslocamento traz a borda esquerda do desenho de volta para a tela.
  return { zoom, posicao: { x: (largura / 2) * (escala - 1) - esquerda * escala, y: Math.min(sobra, Math.max(-sobra, -desvio)) } };
}

/** Altura do visor com zoom acima de 100%: cresce com o desenho ampliado, de 280 px até a altura de leitura. */
function alturaVisor(altura: number, zoom: number) {
  const teto = Math.min(0.55 * window.innerHeight, 480);
  return Math.max(altura, 280, Math.min((altura * zoom) / 100 + 16, teto));
}

const elementoInicio = (visor: HTMLElement | null) => visor?.querySelector('svg[aria-label="Desenho do processo"] g[data-forma=inicio] ellipse');

export default function VisorDesenho({ children, rotulo = "Desenho do fluxo" }: { children: ReactNode; rotulo?: string }) {
  const compartilhado = useContext(Compartilhado);
  const [zoom, definirZoom] = useState(100);
  const [posicao, mover] = useState(origem);
  const [cheia, expandir] = useState(false);
  const inicio = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => {
    if (!cheia) return;
    const sair = (e: KeyboardEvent) => { if (e.key === "Escape") expandir(false); };
    window.addEventListener("keydown", sair);
    return () => window.removeEventListener("keydown", sair);
  }, [cheia]);
  // A altura do visor segue a proporção do desenho: sem faixas vazias em cima e embaixo.
  const quadro = useRef<HTMLDivElement>(null);
  const [proporcao, definirProporcao] = useState<number | null>(null);
  const [largura, definirLargura] = useState(0);
  /** O desenho abriu ampliado no começo do fluxo (celular): avisa que ele continua. */
  const [continua, definirContinua] = useState(false);
  /** Depois que a pessoa mexe no zoom ou arrasta, a abertura não é mais recalculada. */
  const mexeu = useRef(false);
  /** O evento de início está inteiro dentro do visor (sem evento de início, vale a borda esquerda do desenho). */
  const [inicioVisivel, definirInicioVisivel] = useState(true);
  useLayoutEffect(() => {
    const visor = quadro.current;
    const svg = visor?.querySelector('svg[aria-label="Desenho do processo"]');
    if (!visor || !svg) return;
    const area = visor.getBoundingClientRect();
    const marca = elementoInicio(visor);
    if (marca) return definirInicioVisivel(inicioNaTela(area, marca.getBoundingClientRect()));
    // Sem evento de início, a referência é a borda esquerda do desenho (1 px de folga do arredondamento).
    const { left } = svg.getBoundingClientRect();
    definirInicioVisivel(left >= area.left - 1 && left <= area.right);
  }, [zoom, posicao, largura, cheia, continua]);
  useEffect(() => {
    const el = quadro.current;
    const svg = el?.querySelector<SVGSVGElement>('svg[aria-label="Desenho do processo"]');
    const vb = svg?.viewBox.baseVal;
    if (!el || !svg || !vb || !(vb.width > 0 && vb.height > 0)) return;
    definirProporcao(vb.width / vb.height);
    const observador = new ResizeObserver(() => {
      const w = el.clientWidth;
      definirLargura(w);
      if (mexeu.current || !w) return;
      const abertura = ehEstreita() ? aberturaLegivel(svg, w) : null;
      definirZoom(abertura?.zoom ?? 100);
      mover(abertura?.posicao ?? origem);
      definirContinua(!!abertura);
    });
    observador.observe(el);
    return () => observador.disconnect();
  }, [children, compartilhado]);
  if (!compartilhado) return children;
  const ampliar = (valor: number) => {
    mexeu.current = true;
    const novo = limitarZoom(valor);
    const visor = quadro.current;
    if (visor && ehEstreita()) {
      // O ponto de leitura fica parado: o evento de início, se estiver na tela; senão, o centro do visor.
      const area = visor.getBoundingClientRect();
      const marca = elementoInicio(visor)?.getBoundingClientRect();
      const ancora = marca && inicioNaTela(area, marca)
        ? { x: marca.left - area.left - area.width / 2, y: marca.top + marca.height / 2 - area.top - area.height / 2 }
        : origem;
      mover(deslocamentoAoAmpliar(posicao, ancora, novo / zoom));
    }
    definirZoom(novo);
  };
  const ajustar = () => { mexeu.current = true; definirZoom(100); mover(origem); definirContinua(false); };
  const altura = !cheia && zoom > 100 && proporcao && largura ? alturaVisor(largura / proporcao, zoom) : null;
  const botao = "min-h-11 min-w-11 rounded-lg border bg-white px-2 hover:bg-blue-50 disabled:opacity-50";
  return (
    <div className={cheia ? "fixed inset-0 z-50 flex flex-col bg-white p-3 print:static print:block print:p-0" : ""}>
      <div className="mb-2 flex flex-wrap items-center gap-1 text-sm text-blue-800 print:hidden">
        <button className={botao} title="Diminuir zoom" disabled={zoom === 25} onClick={() => ampliar(zoom - 25)}>-</button>
        <output className="w-12 text-center tabular-nums">{zoom}%</output>
        <button className={botao} title="Aumentar zoom" disabled={zoom === 800} onClick={() => ampliar(zoom + 25)}>+</button>
        <button className={botao} onClick={ajustar}>Ajustar</button>
        <button className={botao} aria-pressed={cheia} onClick={() => { ajustar(); expandir(!cheia); }}>{cheia ? "Sair da tela cheia" : "Tela cheia"}</button>
      </div>
      <div ref={quadro} role="group" tabIndex={0} aria-label={`${rotulo}: use as setas para deslocar (com Shift, em passos maiores)`}
        onKeyDown={e => {
          const seta = SETAS[e.key];
          if (!seta || e.altKey || e.ctrlKey || e.metaKey) return;
          e.preventDefault();
          mexeu.current = true;
          const passo = e.shiftKey ? PASSO_MAIOR : PASSO;
          mover(p => ({ x: p.x + seta[0] * passo, y: p.y + seta[1] * passo }));
        }}
        style={cheia || !proporcao ? undefined : altura ? { height: altura } : { aspectRatio: proporcao }}
        className={`visor ${foco} relative cursor-grab touch-none select-none overflow-hidden rounded-lg border bg-gray-50 active:cursor-grabbing print:!aspect-auto print:!h-auto print:max-h-none print:min-h-0 print:overflow-visible print:border-0 ${cheia ? "min-h-0 flex-1" : altura ? "w-full" : proporcao ? "max-h-[80dvh] w-full" : "h-[min(55dvh,480px)]"}`}
        onPointerDown={e => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          mexeu.current = true;
          inicio.current = { id: e.pointerId, x: e.clientX - posicao.x, y: e.clientY - posicao.y };
        }}
        onPointerMove={e => {
          const p = inicio.current;
          if (p?.id === e.pointerId) mover({ x: e.clientX - p.x, y: e.clientY - p.y });
        }}
        onLostPointerCapture={() => { inicio.current = null; }}>
        <div className="h-full print:h-auto print:!transform-none" style={{ transform: `translate(${posicao.x}px, ${posicao.y}px) scale(${zoom / 100})` }}>{children}</div>
      </div>
      {continua && inicioVisivel && !cheia && (
        <p role="status" data-testid="aviso-continuidade-visor" className="mt-1 text-xs text-gray-600 print:hidden">
          Este é o começo do fluxo, que continua à direita: arraste para ver o resto ou toque em Ajustar para ver tudo.
        </p>
      )}
    </div>
  );
}
