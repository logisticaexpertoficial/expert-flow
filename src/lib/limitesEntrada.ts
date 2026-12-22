// Limites somente para entradas novas; nunca normalizar o IndexedDB com esta função.
export const LIMITE_ARQUIVO = 20 * 1024 * 1024;
export const MAX_TEXTO_LIVRE = 10_000;
/** Nome digitado (cliente, fluxo, atividade, cadastro). Nomes maiores já salvos continuam inteiros. */
export const MAX_NOME = 120;
export const ERRO_TAMANHO = "Arquivo acima do limite de 20 MB. Divida o conteúdo e tente novamente.";
export const AVISO_TEXTOS = "Textos importados são limitados a 10.000 caracteres por campo.";

const campos = new Set(["nome", "label", "rotulo", "notas", "premissas", "descricao", "observacoes", "contato", "empresa"]);
export function arquivoExcedeLimite(arquivo: { size: number }): boolean {
  return arquivo.size > LIMITE_ARQUIVO;
}
export function textoExcedeLimite(texto: string): boolean {
  return new TextEncoder().encode(texto).byteLength > LIMITE_ARQUIVO;
}
/** Copia apenas a entrada importada; IDs, imagens e campos estruturais ficam intactos. */
export function limitarTextosImportados(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(limitarTextosImportados);
  if (!v || typeof v !== "object") return v;
  return Object.fromEntries(Object.entries(v).map(([k, valor]) => [
    k, campos.has(k) && typeof valor === "string" ? valor.slice(0, MAX_TEXTO_LIVRE) : limitarTextosImportados(valor),
  ]));
}
export function temTextoLongo(v: unknown): boolean {
  if (!v || typeof v !== "object") return false;
  return Object.entries(v).some(([k, valor]) =>
    campos.has(k) && typeof valor === "string" && valor.length > MAX_TEXTO_LIVRE || temTextoLongo(valor));
}
