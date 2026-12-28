import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ErroIA, montarPedido, organizarTexto } from "../src/lib/ia/cliente.ts";
import { apagarChave, concluirLogin, conectarComChave, desafioPkce, lerChave, prepararLogin, type Armazens } from "../src/lib/ia/conexao.ts";

const armazem = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const armazens = () => ({ sessao: armazem(), local: armazem() }) satisfies Armazens;
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status });
const buscarFixo = (r: () => Response | Promise<Response>, chamadas: [string, RequestInit][] = []) =>
  (async (u: string, i: RequestInit) => { chamadas.push([u, i]); return r(); }) as unknown as typeof fetch;
const cadastro = { cargos: [], sistemas: [] };

test("PKCE: desafio S256 do exemplo da RFC 7636", async () => {
  assert.equal(await desafioPkce("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
});

test("login completo: chave só na sessão por padrão, texto devolvido e pendência usada uma vez", async () => {
  for (const lembrar of [false, true]) {
    const a = armazens();
    const url = new URL(await prepararLogin(a, "https://flow.exemplo", "meu texto", lembrar));
    assert.equal(url.origin + url.pathname, "https://openrouter.ai/auth");
    assert.equal(url.searchParams.get("callback_url"), "https://flow.exemplo/app");
    assert.doesNotMatch(url.toString(), /meu/);
    const volta = new URLSearchParams({ code: "abc", state: url.searchParams.get("state")! });
    const chamadas: [string, RequestInit][] = [];
    const r = await concluirLogin(a, volta, buscarFixo(() => json({ key: "sk-teste" }), chamadas));
    assert.deepEqual(r, { situacao: "conectada", texto: "meu texto" });
    const corpo = JSON.parse(String(chamadas[0][1].body));
    assert.equal(await desafioPkce(corpo.code_verifier), url.searchParams.get("code_challenge"));
    assert.equal(lerChave(a), "sk-teste");
    assert.equal([...a.local.m.values()].includes("sk-teste"), lembrar);
    assert.equal(await concluirLogin(a, volta), null, "o mesmo retorno não vale duas vezes");
    apagarChave(a);
    assert.equal(lerChave(a), null);
    assert.equal(a.sessao.m.size + a.local.m.size, 0);
  }
});

test("retorno sem login pedido, adulterado, cancelado ou com falha não conecta e não perde o texto", async () => {
  const nunca = buscarFixo(() => { throw new Error("não deveria chamar"); });
  assert.equal(await concluirLogin(armazens(), new URLSearchParams("code=x"), nunca), null);
  const casos: [string, typeof fetch, string][] = [
    ["code=x&state=outro", nunca, "erro"],
    ["code=x", nunca, "erro"], // sem state: recusado antes de qualquer troca
    ["code=x&state=", nunca, "erro"],
    ["", nunca, "cancelada"],
    ["error=access_denied", nunca, "cancelada"],
    ["code=x&state=OK", buscarFixo(() => json({ error: {} }, 403)), "erro"],
    ["code=x&state=OK", buscarFixo(() => json({ key: "" })), "erro"],
    ["code=x&state=OK", buscarFixo(() => { throw new TypeError("rede"); }), "erro"],
  ];
  for (const [volta, buscar, situacao] of casos) {
    const a = armazens();
    const estado = new URL(await prepararLogin(a, "https://flow.exemplo", "texto", false)).searchParams.get("state")!;
    const r = await concluirLogin(a, new URLSearchParams(volta.replace("OK", estado)), buscar);
    assert.equal(r?.situacao, situacao, volta);
    assert.equal(r?.texto, "texto");
    assert.equal(lerChave(a), null);
  }
});

test("chave própria: só é guardada depois de o OpenRouter confirmar", async () => {
  const nunca = buscarFixo(() => { throw new Error("não deveria chamar"); });
  const a = armazens();
  assert.match((await conectarComChave(a, "minha senha", false, nunca))!, /sk-or-/);
  assert.match((await conectarComChave(a, "sk-or-v1-abcdef123", false, buscarFixo(() => json({}, 401))))!, /recusou/);
  assert.match((await conectarComChave(a, "sk-or-v1-abcdef123", false, buscarFixo(() => { throw new TypeError("rede"); })))!, /internet/);
  assert.equal(lerChave(a), null);
  const chamadas: [string, RequestInit][] = [];
  assert.equal(await conectarComChave(a, " sk-or-v1-abcdef123 ", false, buscarFixo(() => json({ data: {} }), chamadas)), null);
  assert.equal(chamadas[0][0], "https://openrouter.ai/api/v1/key");
  assert.equal(lerChave(a), "sk-or-v1-abcdef123");
  assert.equal(a.local.m.size, 0, "sem pedir para lembrar, some ao fechar a aba");
});

test("pedido: sem retenção de dados, formato obrigatório e sem R$/h dos cargos", () => {
  const p = montarPedido("relato", { cargos: [{ id: "c", nome: "Conferente", custoHora: 987 }], sistemas: [] });
  assert.deepEqual(p.provider, { data_collection: "deny", require_parameters: true });
  assert.equal(p.response_format.json_schema.strict, true);
  const mensagens = JSON.stringify(p.messages);
  assert.match(mensagens, /Conferente/);
  assert.doesNotMatch(mensagens, /987/);
});

test("falhas viram mensagens claras; só a chave inválida desconecta", async () => {
  const pedir = (r: () => Response | Promise<Response>) => organizarTexto({ chave: "k", enviado: "x", cadastro, buscar: buscarFixo(r) });
  const casos: [() => Response, RegExp, boolean][] = [
    [() => json({}, 401), /Conecte de novo/, true],
    [() => json({}, 402), /sem crédito/, false],
    [() => json({}, 429), /um minuto/, false],
    [() => json({}, 503), /Nenhum modelo/, false],
    [() => new Response("<html>", { status: 502 }), /não respondeu/, false],
    [() => json({ error: { code: 402 } }), /sem crédito/, false],
    [() => json({ choices: [{ error: { code: 429 } }] }), /um minuto/, false],
    [() => json({ choices: [{ finish_reason: "length", message: { content: "{" } }] }), /longo demais/, false],
    [() => json({ choices: [{ message: { content: "desculpe" } }] }), /não encontrou passos/, false],
    [() => new Response("nada"), /não encontrou passos/, false],
    [() => { throw new TypeError("rede"); }, /Confira a internet/, false],
  ];
  for (const [r, mensagem, desconectar] of casos)
    await assert.rejects(pedir(r), (e: unknown) => e instanceof ErroIA && mensagem.test(e.message) && e.desconectar === desconectar, String(mensagem));
});

test("a política de segurança libera só o OpenRouter, igual nos dois modos de publicação", () => {
  const ler = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
  const destino = (s: string) => s.match(/connect-src ([^;`$]+)/)![1].trim();
  for (const f of ["next.config.ts", "vercel.json", "docs/producao.md"]) assert.equal(destino(ler(f)), "'self' https://openrouter.ai", f);
});

test("a chave e o login nunca passam por backup, link ou banco", () => {
  for (const f of ["backup", "compartilhar", "pacoteConsultor", "storage", "store"])
    assert.doesNotMatch(readFileSync(new URL(`../src/lib/${f}.ts`, import.meta.url), "utf8"), /expertflow:ia|lib\/ia|\.\/ia\//, f);
});
