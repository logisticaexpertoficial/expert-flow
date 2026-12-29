import { t as tr } from "../i18n/index.ts";
import type { Cadastro } from "../rascunhoLeitura.ts";
import { ORIGEM_IA } from "./conexao.ts";
import { ESQUEMA_RESPOSTA, INSTRUCAO, lerResposta, montarTexto, type Organizado } from "./organizar.ts";

/** Modelos em ordem de preferência (o segundo entra se o primeiro falhar). Trocar aqui muda o app inteiro. */
export const MODELOS = ["openai/gpt-6-luna", "anthropic/claude-haiku-5.5"];
const TEMPO_LIMITE_MS = 90_000;
const MAX_TOKENS_RESPOSTA = 12_000;

export const SEM_PASSOS = tr("iaErro.semPassos");

/** Erro com texto pronto para a tela. `desconectar`: a chave não serve mais. */
export class ErroIA extends Error {
  readonly desconectar: boolean;
  constructor(mensagem: string, desconectar = false) {
    super(mensagem);
    this.name = "ErroIA";
    this.desconectar = desconectar;
  }
}

function erroDoCodigo(codigo: number): ErroIA {
  if (codigo === 401) return new ErroIA(tr("iaErro.expirou"), true);
  if (codigo === 402) return new ErroIA(tr("iaErro.semCredito"));
  if (codigo === 403) return new ErroIA(tr("iaErro.recusou"));
  if (codigo === 404 || codigo === 503) return new ErroIA(tr("iaErro.semModelo"));
  if (codigo === 429) return new ErroIA(tr("iaErro.muitosPedidos"));
  return new ErroIA(tr("iaErro.respostaRuim"));
}

export function montarPedido(enviado: string, cadastro: Cadastro) {
  const nomes = (l: { nome: string }[]) => l.map((x) => x.nome).join("; ") || "nenhum";
  return {
    models: MODELOS,
    max_tokens: MAX_TOKENS_RESPOSTA,
    // Só provedores que não guardam os dados e que respeitam o formato pedido.
    provider: { data_collection: "deny", require_parameters: true },
    response_format: { type: "json_schema", json_schema: { name: "processo", strict: true, schema: ESQUEMA_RESPOSTA } },
    messages: [
      { role: "system", content: INSTRUCAO },
      { role: "user", content: `Cargos cadastrados: ${nomes(cadastro.cargos)}\nSistemas cadastrados: ${nomes(cadastro.sistemas)}\n\n<relato>\n${enviado}\n</relato>` },
    ],
  };
}

type Corpo = { error?: { code?: unknown }; choices?: { finish_reason?: string; error?: { code?: unknown }; message?: { content?: unknown } }[] };

/** Envia o texto já preparado (`prepararEnvio`) e devolve o rascunho conferido. Lança `ErroIA`. */
export async function organizarTexto(
  { chave, enviado, cadastro, cancelar, buscar = fetch }: { chave: string; enviado: string; cadastro: Cadastro; cancelar?: AbortSignal; buscar?: typeof fetch },
): Promise<Organizado> {
  const limite = AbortSignal.timeout(TEMPO_LIMITE_MS);
  let resposta: Response;
  let corpo: Corpo | null;
  try {
    resposta = await buscar(`${ORIGEM_IA}/api/v1/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
      body: JSON.stringify(montarPedido(enviado, cadastro)),
      signal: cancelar ? AbortSignal.any([cancelar, limite]) : limite,
    });
    corpo = (await resposta.json().catch((e: unknown) => { if (limite.aborted || cancelar?.aborted) throw e; return null; })) as Corpo | null;
  } catch (e) {
    if (cancelar?.aborted) throw e;
    throw new ErroIA(limite.aborted ? tr("iaErro.demorou") : tr("iaErro.semRede"));
  }
  if (!resposta.ok) throw erroDoCodigo(resposta.status);
  // O OpenRouter pode responder 200 e trazer o erro no corpo.
  const escolha = corpo?.choices?.[0];
  const erro = corpo?.error ?? escolha?.error;
  if (erro) throw erroDoCodigo(Number(erro.code));
  if (escolha?.finish_reason === "length") throw new ErroIA(tr("iaErro.longo"));
  const lido = typeof escolha?.message?.content === "string" ? lerResposta(escolha.message.content) : null;
  if (!lido) throw new ErroIA(tr("iaErro.semPassos"));
  return montarTexto(lido, enviado, cadastro);
}
