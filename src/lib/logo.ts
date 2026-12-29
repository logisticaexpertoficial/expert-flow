// Logo dos sistemas: redimensionado no navegador e guardado como data URL dentro dos dados.
// Limites pequenos de propósito, para o IndexedDB e os backups JSON não incharem.
import { t as tr } from "./i18n/index.ts";

export const LADO_MAX_LOGO = 128;
/** Tamanho máximo do arquivo escolhido pelo usuário (antes de redimensionar). */
export const LIMITE_ARQUIVO_LOGO = 5 * 1024 * 1024;
/** Tamanho máximo do data URL gravado (~75 KB de imagem). */
export const LIMITE_DATA_URL_LOGO = 100_000;

const FORMATO_DATA_URL = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;

/** Encaixa a imagem num quadrado de `max` px mantendo a proporção (nunca aumenta). */
export function dimensoesLogo(largura: number, altura: number, max = LADO_MAX_LOGO): { largura: number; altura: number } {
  if (!(largura > 0) || !(altura > 0)) return { largura: 0, altura: 0 };
  const escala = Math.min(1, max / Math.max(largura, altura));
  return { largura: Math.max(1, Math.round(largura * escala)), altura: Math.max(1, Math.round(altura * escala)) };
}

/** Confere se o valor é um logo aceitável (png/jpeg/webp em base64, dentro do limite). */
export function logoValido(v: unknown): v is string {
  return typeof v === "string" && v.length <= LIMITE_DATA_URL_LOGO && FORMATO_DATA_URL.test(v);
}

export type ResultadoLogo = { ok: true; dataUrl: string } | { ok: false; erro: string };

/** Lê o arquivo, redimensiona para no máximo 128 px e devolve o data URL. Só roda no navegador. */
export async function prepararLogo(arquivo: File): Promise<ResultadoLogo> {
  if (!arquivo.type.startsWith("image/")) return { ok: false, erro: tr("logo.tipo") };
  if (arquivo.size > LIMITE_ARQUIVO_LOGO) return { ok: false, erro: tr("logo.grande") };
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const { largura, altura } = dimensoesLogo(img.naturalWidth || LADO_MAX_LOGO, img.naturalHeight || LADO_MAX_LOGO);
    if (!largura) return { ok: false, erro: tr("logo.ilegivel") };
    const canvas = document.createElement("canvas");
    canvas.width = largura;
    canvas.height = altura;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { ok: false, erro: tr("logo.semSuporte") };
    ctx.drawImage(img, 0, 0, largura, altura);
    // PNG preserva transparência; se ficar grande, tenta WEBP e JPEG com compressão.
    for (const [tipo, qualidade] of [["image/png", undefined], ["image/webp", 0.85], ["image/jpeg", 0.85]] as const) {
      const dataUrl = canvas.toDataURL(tipo, qualidade);
      if (logoValido(dataUrl)) return { ok: true, dataUrl };
    }
    return { ok: false, erro: tr("logo.aindaGrande") };
  } catch {
    return { ok: false, erro: tr("logo.ilegivel") };
  } finally {
    URL.revokeObjectURL(url);
  }
}
