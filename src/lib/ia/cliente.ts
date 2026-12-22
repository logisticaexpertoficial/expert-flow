import type { Cadastro } from "../rascunhoLeitura.ts";
import { ORIGEM_IA } from "./conexao.ts";
import { ESQUEMA_RESPOSTA, INSTRUCAO, lerResposta, montarTexto, type Organizado } from "./organizar.ts";

/** Modelos em ordem de preferência (o segundo entra se o primeiro falhar). Trocar aqui muda o app inteiro. */
export const MODELOS = ["openai/gpt-6-luna", "anthropic/claude-haiku-5.5"];
const TEMPO_LIMITE_MS = 90_000;
const MAX_TOKENS_RESPOSTA = 12_000;

export const SEM_PASSOS = "A IA não encontrou passos de processo neste texto. Conte o que acontece, em ordem, e tente de novo.";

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
  if (codigo === 401) return new ErroIA("A conexão com a IA expirou ou foi cancelada. Conecte de novo.", true);
  if (codigo === 402) return new ErroIA("Sua conta do OpenRouter está sem crédito. Adicione crédito em openrouter.ai e tente de novo.");
  if (codigo === 403) return new ErroIA("O OpenRouter recusou este pedido. Confira as permissões e os limites da sua conta.");
  if (codigo === 404 || codigo === 503) return new ErroIA("Nenhum modelo que não guarda dados está disponível agora. Tente de novo em alguns minutos.");
  if (codigo === 429) return new ErroIA("Muitos pedidos em pouco tempo. Espere um minuto e tente de novo.");
  return new ErroIA("A IA não respondeu direito. Seu texto não mudou; tente de novo.");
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
    throw new ErroIA(limite.aborted ? "A IA demorou demais. Seu texto não mudou; tente de novo." : "Não foi possível falar com o OpenRouter. Confira a internet e tente de novo.");
  }
  if (!resposta.ok) throw erroDoCodigo(resposta.status);
  // O OpenRouter pode responder 200 e trazer o erro no corpo.
  const escolha = corpo?.choices?.[0];
  const erro = corpo?.error ?? escolha?.error;
  if (erro) throw erroDoCodigo(Number(erro.code));
  if (escolha?.finish_reason === "length") throw new ErroIA("O texto é longo demais para uma resposta só. Divida em partes e tente de novo.");
  const lido = typeof escolha?.message?.content === "string" ? lerResposta(escolha.message.content) : null;
  if (!lido) throw new ErroIA(SEM_PASSOS);
  return montarTexto(lido, enviado, cadastro);
}
