/** Remove marcas de quebra discricionária sem mudar o nome salvo. */
export function palavrasTitulo(nome: string): string[] {
  return nome.replace(/[\u00ad\u200b]/g, "").split(/\s+/).filter(Boolean);
}

/** Mantém o maior prefixo que cabe e prefere unir a reticência à última palavra. */
export function truncarTitulo(palavras: string[], cabe: (trecho: string[]) => boolean): string[] {
  if (cabe(palavras)) return palavras;

  for (let quantidade = palavras.length - 1; quantidade > 0; quantidade--) {
    const trecho = palavras.slice(0, quantidade);
    const junto = [...trecho.slice(0, -1), `${trecho[quantidade - 1]}…`];
    if (cabe(junto)) return junto;

    const separado = [...trecho, "…"];
    if (cabe(separado)) return separado;
  }
  // Em um espaço muito estreito, preservar a primeira palavra tem prioridade.
  return palavras.length > 1 && cabe(palavras.slice(0, 1)) ? palavras.slice(0, 1) : ["…"];
}


/** Reduz a fonte só o suficiente para acomodar a palavra mais larga medida. */
export function fonteParaPalavra(fonte: number, minima: number, largura: number, larguraPalavra: number): number {
  if (larguraPalavra <= largura) return fonte;
  return Math.max(Math.min(fonte, minima), Math.floor(fonte * largura / larguraPalavra * 10) / 10);
}

export type Medicao = { nome: string; palavras: string[]; fonte?: number };

export function criarCacheTitulos(limite = 1024) {
  const medidas = new Map<string, Medicao>();
  return {
    limpar: () => medidas.clear(),
    obter(parametros: readonly (string | number | undefined)[], medir: () => Medicao) {
      const chave = JSON.stringify(parametros);
      const anterior = medidas.get(chave);
      if (anterior) return anterior;
      const medida = medir();
      if (medidas.size >= limite) medidas.delete(medidas.keys().next().value!);
      medidas.set(chave, medida);
      return medida;
    },
  };
}

export const cacheTitulos = criarCacheTitulos();
const assinantes = new Map<Element, (largura: number, forcar?: boolean) => void>();
let observador: ResizeObserver | undefined;

function atualizarFonte() {
  cacheTitulos.limpar();
  assinantes.forEach((medir, el) => medir(el.clientWidth, true));
}

export function observarTitulo(el: Element, medir: (largura: number, forcar?: boolean) => void) {
  if (!observador) {
    observador = new ResizeObserver((entradas) => {
      for (const { target, contentRect } of entradas) {
        const medir = assinantes.get(target);
        if (!medir) continue;
        if (target.hasAttribute("data-reservar-altura") && contentRect.height > 0)
          target.parentElement?.style.setProperty("--altura-titulo", `${contentRect.height}px`);
        medir(Math.round(contentRect.width));
      }
    });
    document.fonts.addEventListener("loadingdone", atualizarFonte);
  }
  assinantes.set(el, medir);
  observador.observe(el);
  medir(el.clientWidth);
  return () => {
    assinantes.delete(el);
    observador?.unobserve(el);
    // A troca de nível de zoom desmonta e monta títulos no mesmo ciclo.
    if (!assinantes.size) queueMicrotask(() => {
      if (assinantes.size) return;
      observador?.disconnect();
      observador = undefined;
      document.fonts.removeEventListener("loadingdone", atualizarFonte);
      cacheTitulos.limpar();
    });
  };
}
