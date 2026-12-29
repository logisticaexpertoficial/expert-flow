// Só apresentação por idioma. Moeda e números continuam como em formato.ts (R$, separadores pt-BR).
import { formatarBRL, formatarBRLCanvas, formatarBRLCompacto, formatarData, type PeriodoBRL } from "../formato.ts";
import { idiomaAtivo, type Idioma } from "./index.ts";

/** Troca apenas os sufixos em português ("/mês", "mil") de um texto já formatado. */
export function localizarUnidades(texto: string, idioma: Idioma = idiomaAtivo()): string {
  if (idioma === "pt-BR") return texto;
  return texto
    .replace(/\/mês/g, "/month")
    .replace(/\/ciclo/g, "/cycle")
    .replace(/\/ano/g, "/year")
    .replace(/(\d)\smil(?![a-zà-ú])/g, "$1k")
    .replace(/(\d)\smi(?![a-zà-ú])/g, "$1M");
}

export function brl(valor: number, periodo?: PeriodoBRL, idioma?: Idioma): string {
  return localizarUnidades(formatarBRL(valor, periodo), idioma);
}

export function brlCompacto(valor: number, periodo?: PeriodoBRL, idioma?: Idioma): string {
  return localizarUnidades(formatarBRLCompacto(valor, periodo), idioma);
}

export function brlCanvas(valor: number, periodo?: PeriodoBRL, idioma?: Idioma): string {
  return localizarUnidades(formatarBRLCanvas(valor, periodo), idioma);
}

/** Em inglês a data sai por extenso curto ("29 Dec 2026"), para não confundir dia e mês. */
export function dataLocal(data: Date | string, idioma: Idioma = idiomaAtivo()): string {
  if (idioma === "pt-BR") return formatarData(data);
  const d = typeof data === "string" ? new Date(data) : data;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
