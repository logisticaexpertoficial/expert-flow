// Exportar o desenho do fluxo (SVG ou PNG). O SVG vem do próprio DOM (o mesmo desenho do relatório),
// então o arquivo mostra exatamente o que está na tela, inclusive o modo "sem R$".

const NS = "http://www.w3.org/2000/svg";
const FONTE = "Inter, 'Inter Variable', Arial, Helvetica, sans-serif";

export type SvgPronto = { texto: string; largura: number; altura: number };

/** Converte o <svg> do desenho em um SVG independente (com xmlns, tamanho e fonte), sem alterar o original. */
export function prepararSvg(svg: SVGSVGElement): SvgPronto {
  const vb = svg.viewBox.baseVal;
  const largura = Math.max(1, Math.round(vb?.width || svg.clientWidth || 800));
  const altura = Math.max(1, Math.round(vb?.height || svg.clientHeight || 600));
  const copia = svg.cloneNode(true) as SVGSVGElement;
  copia.setAttribute("xmlns", NS);
  copia.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
  copia.setAttribute("width", String(largura));
  copia.setAttribute("height", String(altura));
  copia.setAttribute("font-family", FONTE);
  copia.removeAttribute("class");
  copia.removeAttribute("style");
  // Fundo branco: PNG e visualizadores sem fundo mostrariam o desenho sobre preto.
  const fundo = document.createElementNS(NS, "rect");
  fundo.setAttribute("width", String(largura));
  fundo.setAttribute("height", String(altura));
  fundo.setAttribute("fill", "#ffffff");
  copia.insertBefore(fundo, copia.firstChild);
  return { texto: `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(copia)}`, largura, altura };
}

function baixarBlob(nome: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function baixarSvg(svg: SVGSVGElement, nomeArquivo: string) {
  baixarBlob(nomeArquivo, new Blob([prepararSvg(svg).texto], { type: "image/svg+xml;charset=utf-8" }));
}

/** PNG com 2× de resolução (nítido em tela e em slides), limitado a 8000 px no maior lado. */
export async function baixarPng(svg: SVGSVGElement, nomeArquivo: string) {
  const { texto, largura, altura } = prepararSvg(svg);
  const escala = Math.min(2, 8000 / Math.max(largura, altura));
  const url = URL.createObjectURL(new Blob([texto], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    await new Promise<void>((ok, erro) => {
      img.onload = () => ok();
      img.onerror = () => erro(new Error("Não foi possível desenhar o fluxo em imagem."));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(largura * escala);
    canvas.height = Math.round(altura * escala);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Seu navegador não conseguiu criar a imagem.");
    ctx.scale(escala, escala);
    ctx.drawImage(img, 0, 0, largura, altura);
    const png = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
    if (!png) throw new Error("Não foi possível gerar o PNG.");
    baixarBlob(nomeArquivo, png);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function nomeImagem(base: string, cenario: string, ext: "svg" | "png"): string {
  const slug = base.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "fluxo";
  return `${slug}-${cenario}.${ext}`;
}
