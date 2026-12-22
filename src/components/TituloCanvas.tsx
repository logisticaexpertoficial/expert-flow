"use client";

import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { cacheTitulos, observarTitulo, type Medicao, fonteParaPalavra, palavrasTitulo, truncarTitulo } from "@/lib/tituloCanvas";

export function TituloCanvas({ nome, dica = nome, linhas = 3, fonte, fonteMinima, className, testId, reservarAltura }: {
  nome: string;
  dica?: string;
  linhas?: number;
  fonte?: number;
  fonteMinima?: number;
  className: string;
  testId: string;
  reservarAltura?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [textoMedido, definirTextoMedido] = useState<Medicao>();

  useLayoutEffect(() => {
    const el = ref.current!;
    let larguraAnterior = -1;

    const medir = (largura: number, forcar = false) => {
      if (!(largura > 0) || (!forcar && largura === larguraAnterior)) return;
      larguraAnterior = largura;
      // A classe define peso, entrelinha e espaçamento. A fonte é comum ao canvas.
      const chave = [nome, className, fonte, fonteMinima, largura, linhas];
      definirTextoMedido(cacheTitulos.obter(chave, () => {
        // A cópia usa a mesma tipografia e largura, sem participar do tamanho do nó.
        const prova = el.cloneNode(false) as HTMLSpanElement;
        prova.removeAttribute("data-testid");
        prova.style.cssText += "position:absolute;visibility:hidden;overflow:visible;max-height:none;margin:0;";
        prova.style.width = `${largura}px`;
        el.append(prova);
        const palavrasNome = palavrasTitulo(nome);
        const preencher = (trecho: string[]) => {
          prova.replaceChildren(...trecho.flatMap((palavra, i) => {
            const bloco = document.createElement("span");
            bloco.className = "whitespace-nowrap";
            bloco.textContent = palavra;
            return i ? [" ", bloco] : [bloco];
          }));
        };
        let fonteAjustada = fonte;
        if (fonte !== undefined && fonteMinima !== undefined) {
          prova.style.fontSize = `${fonte}px`;
          prova.style.width = "max-content";
          let maiorLargura = 0;
          for (const palavra of palavrasNome) {
            preencher([palavra]);
            maiorLargura = Math.max(maiorLargura, parseFloat(getComputedStyle(prova).width));
          }
          fonteAjustada = fonteParaPalavra(fonte, fonteMinima, largura, maiorLargura);
          prova.style.fontSize = `${fonteAjustada}px`;
          prova.style.width = `${largura}px`;
        } else {
          prova.style.fontSize = fonte === undefined ? "" : `${fonte}px`;
        }
        const alturaLinha = parseFloat(getComputedStyle(prova).lineHeight);
        const palavras = truncarTitulo(palavrasNome, (trecho) => {
          preencher(trecho);
          return prova.scrollWidth <= prova.clientWidth && prova.clientHeight <= Math.round(alturaLinha * linhas);
        });
        prova.remove();
        return { nome, palavras, fonte: fonteAjustada };
      }));
    };

    return observarTitulo(el, medir);
  }, [nome, linhas, fonte, fonteMinima, className]);

  const palavras = textoMedido?.nome === nome ? textoMedido.palavras : palavrasTitulo(nome);
  return (
    <span ref={ref} title={dica} data-testid={testId} data-reservar-altura={reservarAltura || undefined}
      className={`block min-w-0 overflow-hidden whitespace-normal break-normal [hyphens:none] ${className}`}
      style={{ fontSize: textoMedido?.nome === nome ? textoMedido.fonte : fonte }}>
      {palavras.map((palavra, i) => (
        <Fragment key={i}>{i > 0 ? " " : ""}<span className="whitespace-nowrap">{palavra}</span></Fragment>
      ))}
    </span>
  );
}
