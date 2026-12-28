// Conexão com o OpenRouter: login do próprio usuário (OAuth com PKCE), sem servidor e sem segredo no app.
// A chave pertence à conta do usuário. Fica fora do IndexedDB: nunca entra em backup, link ou .obp.

export const ORIGEM_IA = "https://openrouter.ai";
const CHAVE_API = "expertflow:ia:chave:v1";
const CHAVE_PENDENTE = "expertflow:ia:login:v1";
/** Mesma validade do código de autorização do OpenRouter. */
const VALIDADE_LOGIN_MS = 10 * 60 * 1000;

export type Armazem = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** `sessao` some ao fechar a aba; `local` fica neste computador (só se a pessoa pedir). */
export type Armazens = { sessao: Armazem; local: Armazem };
type LoginPendente = { verificador: string; estado: string; lembrar: boolean; texto: string; em: number };
export type RetornoLogin = { situacao: "conectada" | "cancelada" | "erro"; texto: string; erro?: string };

export function armazensDoNavegador(): Armazens | null {
  try {
    return { sessao: window.sessionStorage, local: window.localStorage };
  } catch {
    return null; // Navegador com armazenamento bloqueado.
  }
}

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const aleatorio = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

export async function desafioPkce(verificador: string): Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verificador))));
}

export function lerChave(a: Armazens): string | null {
  return a.sessao.getItem(CHAVE_API) ?? a.local.getItem(CHAVE_API);
}

export function apagarChave(a: Armazens): void {
  a.sessao.removeItem(CHAVE_API);
  a.local.removeItem(CHAVE_API);
}

/** Conecta com uma chave que a pessoa já tem. Só guarda depois de o OpenRouter confirmar. Devolve o erro, ou `null`. */
export async function conectarComChave(a: Armazens, digitada: string, lembrar: boolean, buscar: typeof fetch = fetch): Promise<string | null> {
  const chave = digitada.trim();
  if (!/^sk-or-[\w-]{8,}$/.test(chave)) return "Cole a chave inteira do OpenRouter. Ela começa com sk-or-.";
  try {
    const r = await buscar(`${ORIGEM_IA}/api/v1/key`, { headers: { Authorization: `Bearer ${chave}` } });
    if (r.status === 401 || r.status === 403) return "O OpenRouter recusou esta chave. Confira se ela está ativa.";
    if (!r.ok) return "O OpenRouter não respondeu direito. Tente de novo em um minuto.";
  } catch {
    return "Não foi possível falar com o OpenRouter. Confira a internet e tente de novo.";
  }
  apagarChave(a);
  (lembrar ? a.local : a.sessao).setItem(CHAVE_API, chave);
  return null;
}

/** Guarda o texto em edição (a página sai para o login) e devolve o endereço de autorização. */
export async function prepararLogin(a: Armazens, origem: string, texto: string, lembrar: boolean): Promise<string> {
  const pendente: LoginPendente = { verificador: aleatorio(), estado: aleatorio(), lembrar, texto, em: Date.now() };
  a.sessao.setItem(CHAVE_PENDENTE, JSON.stringify(pendente));
  const url = new URL("/auth", ORIGEM_IA);
  url.searchParams.set("callback_url", `${origem}/app`);
  url.searchParams.set("code_challenge", await desafioPkce(pendente.verificador));
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("key_label", "Expert Flow");
  url.searchParams.set("state", pendente.estado);
  return url.toString();
}

/** O login pendente vale uma vez: é apagado antes de qualquer uso. */
function consumirPendente(a: Armazens): LoginPendente | null {
  const bruto = a.sessao.getItem(CHAVE_PENDENTE);
  a.sessao.removeItem(CHAVE_PENDENTE);
  try {
    const p = JSON.parse(bruto ?? "null") as Partial<LoginPendente> | null;
    if (typeof p?.verificador !== "string" || typeof p.estado !== "string") return null;
    return { verificador: p.verificador, estado: p.estado, lembrar: p.lembrar === true, texto: typeof p.texto === "string" ? p.texto : "", em: Number(p.em) || 0 };
  } catch {
    return null;
  }
}

/** Volta do OpenRouter. `null` = esta abertura da página não tem relação com o login. */
export async function concluirLogin(a: Armazens, parametros: URLSearchParams, buscar: typeof fetch = fetch): Promise<RetornoLogin | null> {
  const p = consumirPendente(a);
  if (!p) return null;
  const falha = (erro: string): RetornoLogin => ({ situacao: "erro", texto: p.texto, erro });
  const codigo = parametros.get("code");
  if (!codigo) return { situacao: "cancelada", texto: p.texto };
  // O OpenRouter devolve o `state` em todo login autorizado: sem ele, ou com outro, a volta não é a que pedimos.
  if (parametros.get("state") !== p.estado) return falha("A resposta do login não confere com o pedido. Tente conectar de novo.");
  if (Date.now() - p.em > VALIDADE_LOGIN_MS) return falha("O login demorou demais e expirou. Tente conectar de novo.");
  try {
    const r = await buscar(`${ORIGEM_IA}/api/v1/auth/keys`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: codigo, code_verifier: p.verificador, code_challenge_method: "S256" }),
    });
    const corpo = (await r.json()) as { key?: unknown };
    if (!r.ok || typeof corpo.key !== "string" || !corpo.key) return falha("O OpenRouter não concluiu a conexão. Tente conectar de novo.");
    apagarChave(a);
    (p.lembrar ? a.local : a.sessao).setItem(CHAVE_API, corpo.key);
    return { situacao: "conectada", texto: p.texto };
  } catch {
    return falha("Não foi possível falar com o OpenRouter. Confira a internet e tente de novo.");
  }
}
