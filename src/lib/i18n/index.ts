// i18n sem dependências. O SSR e a 1ª passagem de hidratação sempre usam pt-BR.
import { en } from "./en.ts";
import { ptBR, type Chave } from "./ptBR.ts";

export type { Chave };
export type Idioma = "pt-BR" | "en";
export type Vars = Record<string, string | number>;
export type Traduzir = (chave: Chave, vars?: Vars) => string;

export const CHAVE_IDIOMA = "opsbp:idioma:v1";
export const IDIOMA_PADRAO: Idioma = "pt-BR";

/** Escolha salva vence; sem ela, só o idioma principal do navegador em inglês muda o padrão. */
export function detectarIdiomaInicial(salvo: string | null | undefined, idiomasNavegador: string | readonly string[] | null | undefined): Idioma {
  if (salvo === "pt-BR" || salvo === "en") return salvo;
  const principal = typeof idiomasNavegador === "string" ? idiomasNavegador : idiomasNavegador?.[0];
  return principal?.toLowerCase().startsWith("en") ? "en" : IDIOMA_PADRAO;
}

/** `catalogoEn` só é trocado em teste, para simular chave ausente (cai no pt-BR). */
export function traduzir(idioma: Idioma, chave: Chave, vars?: Vars, catalogoEn: Partial<Record<Chave, string>> = en): string {
  const texto: string = (idioma === "en" ? catalogoEn[chave] : undefined) ?? ptBR[chave] ?? chave;
  if (!vars) return texto;
  return texto.replace(/\{(\w+)\}/g, (marca, nome: string) => (vars[nome] === undefined ? marca : String(vars[nome])));
}

// Idioma ativo para mensagens geradas fora do React (src/lib). Só muda no cliente, pelo IdiomaProvider.
let ativo: Idioma = IDIOMA_PADRAO;

export function idiomaAtivo(): Idioma {
  return ativo;
}

export function definirIdiomaAtivo(idioma: Idioma): void {
  ativo = idioma;
}

/** Tradução no idioma ativo. Nunca chamar no nível do módulo: o texto ficaria preso em pt-BR. */
export const t: Traduzir = (chave, vars) => traduzir(ativo, chave, vars);
