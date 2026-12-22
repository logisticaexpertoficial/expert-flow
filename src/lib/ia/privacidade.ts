/** Limite do texto enviado: cabe uma transcrição de reunião e evita custo por engano. */
export const LIMITE_ENVIO = 40_000;

export type Envio = { texto: string; ocultados: number };

const OCULTAR: [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "(e-mail oculto)"],
  [/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, "(CNPJ oculto)"],
  [/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, "(CPF oculto)"],
  [/(?:\+55\s*)?\(?\b\d{2}\)?\s*9?\d{4}-\d{4}\b/g, "(telefone oculto)"],
  [/R\$\s*\d[\d.,]*\d?(?:\s*(?:mil|milh(?:ão|ões)|mi)\b)?/gi, "(valor oculto)"],
  [/\b\d[\d.,]*(?:\s*mil)?\s*(?:reais|real)\b/gi, "(valor oculto)"],
];

/** Tira do texto valores em R$, e-mails, telefones, CPF e CNPJ. Nomes não são reconhecidos: a tela avisa. */
export function prepararEnvio(original: string): Envio {
  let ocultados = 0;
  let texto = original.trim();
  for (const [padrao, troca] of OCULTAR) texto = texto.replace(padrao, () => { ocultados += 1; return troca; });
  return { texto, ocultados };
}
