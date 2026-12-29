import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gerarBackup, lerBackup } from "../src/lib/backup.ts";
import { criarPacote, lerPacote } from "../src/lib/compartilhar.ts";
import { criarClienteDeModelo, MODELOS } from "../src/lib/modelos.ts";
import type { Cliente } from "../src/lib/tipos.ts";
import { versaoApp } from "../src/lib/versao.ts";

// Confere docs/schema/ sem biblioteca: um validador pequeno, que cobre só as palavras-chave usadas nos
// esquemas e falha se aparecer alguma que ele não conheça (nada passa sem ser verificado).

type Esquema = Record<string, unknown>;
const ler = (caminho: string) => JSON.parse(readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8"));
const backup: Esquema = ler("docs/schema/backup.schema.json");
const compartilhamento: Esquema = ler("docs/schema/compartilhamento.schema.json");
const exemploBackup = ler("docs/schema/exemplos/backup-v3-exemplo.json");
const exemploPacote = ler("docs/schema/exemplos/compartilhamento-v3-exemplo.obp.json");
const documentos = new Map([backup, compartilhamento].map((e) => [e.$id as string, e]));

const ANOTACOES = new Set(["$schema", "$id", "$defs", "title", "description", "format"]);
const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const tipoDe = (v: unknown) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);

function resolver(ref: string, raiz: Esquema): { esquema: Esquema; raiz: Esquema } {
  const url = new URL(ref, raiz.$id as string);
  const ponteiro = url.hash.slice(1);
  url.hash = "";
  const documento = documentos.get(url.href);
  assert.ok(documento, `esquema desconhecido: ${ref}`);
  let alvo: unknown = documento;
  for (const parte of decodeURIComponent(ponteiro).split("/").slice(1)) alvo = (alvo as Esquema)[parte];
  assert.ok(ehObjeto(alvo), `referência quebrada: ${ref}`);
  return { esquema: alvo, raiz: documento };
}

/** Erros de `valor` contra `esquema`. `usados` recebe as propriedades declaradas que apareceram no valor. */
function validar(valor: unknown, esquema: Esquema, raiz = esquema, caminho = "$", usados?: Set<unknown>): string[] {
  const erros: string[] = [];
  const sub = (v: unknown, e: unknown, c = caminho) => validar(v, e as Esquema, raiz, c, usados);
  for (const [chave, regra] of Object.entries(esquema)) {
    if (ANOTACOES.has(chave)) continue;
    const falha = (condicao: boolean) => { if (condicao) erros.push(`${caminho}: ${chave}`); };
    switch (chave) {
      case "$ref": {
        const alvo = resolver(regra as string, raiz);
        erros.push(...validar(valor, alvo.esquema, alvo.raiz, caminho, usados));
        break;
      }
      case "type": falha(![regra].flat().includes(tipoDe(valor))); break;
      case "const": falha(valor !== regra); break;
      case "enum": falha(!(regra as unknown[]).includes(valor)); break;
      case "minimum": falha(typeof valor === "number" && valor < (regra as number)); break;
      case "maximum": falha(typeof valor === "number" && valor > (regra as number)); break;
      case "exclusiveMinimum": falha(typeof valor === "number" && valor <= (regra as number)); break;
      case "minLength": falha(typeof valor === "string" && [...valor].length < (regra as number)); break;
      case "maxLength": falha(typeof valor === "string" && [...valor].length > (regra as number)); break;
      case "pattern": falha(typeof valor === "string" && !new RegExp(regra as string, "u").test(valor)); break;
      case "minItems": falha(Array.isArray(valor) && valor.length < (regra as number)); break;
      case "minProperties": falha(ehObjeto(valor) && Object.keys(valor).length < (regra as number)); break;
      case "required":
        if (ehObjeto(valor)) for (const campo of regra as string[]) if (!(campo in valor)) erros.push(`${caminho}.${campo}: required`);
        break;
      case "properties":
        if (ehObjeto(valor)) for (const [campo, e] of Object.entries(regra as Esquema)) {
          if (!(campo in valor)) continue;
          usados?.add(e);
          erros.push(...sub(valor[campo], e, `${caminho}.${campo}`));
        }
        break;
      case "items":
        if (Array.isArray(valor)) valor.forEach((v, i) => erros.push(...sub(v, regra, `${caminho}[${i}]`)));
        break;
      case "anyOf": falha(!(regra as Esquema[]).some((e) => sub(valor, e).length === 0)); break;
      case "if": if (sub(valor, regra).length === 0) erros.push(...sub(valor, esquema.then)); break;
      case "then": break;
      default: assert.fail(`palavra-chave não coberta pelo teste: ${chave}`);
    }
  }
  return erros;
}

/** Percorre só os lugares que contêm esquemas (nomes de propriedades não são palavras-chave). */
function* percorrer(e: Esquema, caminho = "#"): Generator<[string, Esquema]> {
  yield [caminho, e];
  for (const grupo of ["properties", "$defs"]) {
    for (const [nome, filho] of Object.entries((e[grupo] ?? {}) as Esquema)) yield* percorrer(filho as Esquema, `${caminho}/${grupo}/${nome}`);
  }
  if (e.items) yield* percorrer(e.items as Esquema, `${caminho}/items`);
  for (const [i, filho] of ((e.anyOf ?? []) as Esquema[]).entries()) yield* percorrer(filho, `${caminho}/anyOf/${i}`);
}

const semErros = (valor: unknown, esquema: Esquema, nome: string) => assert.deepEqual(validar(valor, esquema), [], nome);
const comoJSON = <T>(v: T): T => JSON.parse(JSON.stringify(v));
function clientesDe(texto: string): Cliente[] {
  const r = lerBackup(texto);
  assert.ok(r.ok, r.ok ? "" : r.erros.join("\n"));
  return r.valor;
}

test("esquemas: Draft 2020-12, referências resolvem e toda propriedade tem descrição", () => {
  for (const esquema of documentos.values()) {
    assert.equal(esquema.$schema, "https://json-schema.org/draft/2020-12/schema");
    for (const [caminho, e] of percorrer(esquema)) {
      if (typeof e.$ref === "string") resolver(e.$ref, esquema);
      if (/\/properties\/[^/]+$/.test(caminho)) assert.ok(e.description || e.$ref, `${caminho} sem descrição`);
      const propriedades = (e.properties ?? {}) as Esquema;
      for (const campo of (e.required ?? []) as string[]) assert.ok(campo in propriedades, `${caminho}: ${campo} obrigatório e não descrito`);
    }
  }
});

test("exemplos versionados seguem os esquemas e são lidos pelo app sem perder nenhum campo", () => {
  semErros(exemploBackup, backup, "backup");
  semErros(exemploPacote, compartilhamento, "compartilhamento");
  // O leitor descarta o que não conhece: se nada mudou, todo campo do exemplo existe de fato no app.
  assert.deepEqual(comoJSON(clientesDe(JSON.stringify(exemploBackup))), exemploBackup.clientes);
  const pacote = lerPacote(exemploPacote);
  assert.ok(pacote.ok);
  assert.deepEqual(comoJSON(pacote.valor.pacote), exemploPacote);
});

test("os exemplos usam toda propriedade descrita (o esquema não inventa campo)", () => {
  const usados = new Set<unknown>();
  validar(exemploBackup, backup, backup, "$", usados);
  validar(exemploPacote, compartilhamento, compartilhamento, "$", usados);
  const sobrando = [...documentos.values()].flatMap((e) => [...percorrer(e)])
    .filter(([caminho, e]) => /\/properties\/[^/]+$/.test(caminho) && !usados.has(e)).map(([caminho]) => caminho);
  assert.deepEqual(sobrando, []);
});

test("fixtures v3 e todos os modelos prontos seguem os esquemas", () => {
  for (const nome of ["modelo-armazem-referencia", "modelo-cd-exemplo"]) semErros(ler(`tests/fixtures/${nome}.json`), backup, nome);
  for (const { id } of MODELOS) {
    const cliente = criarClienteDeModelo(id);
    semErros(comoJSON(gerarBackup([cliente], "cliente")), backup, id);
    for (const semCustos of [true, false]) {
      semErros(comoJSON(criarPacote(cliente, cliente.fluxos[0].id, { semCustos })), compartilhamento, id);
    }
  }
});

test("backups antigos (v0.1 e v0.2) não são v3, mas a migração os aceita e o resultado segue o esquema", () => {
  const v01 = {
    nodes: [{ id: "1", position: { x: 0, y: 0 }, data: { label: "Separar", tempoMinutos: 5, frequenciaMensal: 10, custoHora: 40 } }],
    edges: [],
  };
  for (const antigo of [ler("tests/fixtures/backup-v02.json"), v01]) {
    assert.notDeepEqual(validar(antigo, backup), []);
    semErros(comoJSON(gerarBackup(clientesDe(JSON.stringify(antigo)), "tudo")), backup, "migrado");
  }
});

test("esquema e leitor do app recusam os mesmos arquivos inválidos", () => {
  type Alteravel = { clientes: Record<string, any>[] } & Record<string, unknown>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const casos: Record<string, (b: Alteravel) => void> = {
    "app errado": (b) => { b.app = "outro"; },
    "versão futura": (b) => { b.versao = 4; },
    "sem clientes": (b) => { b.clientes = []; },
    "cliente sem nome": (b) => { delete b.clientes[0].nome; },
    "custo negativo": (b) => { b.clientes[0].cargos[0].custoHora = -1; },
    "logo que não é imagem": (b) => { b.clientes[0].sistemas[0].logo = "data:text/html;base64,AAAA"; },
    "modo desconhecido": (b) => { b.clientes[0].fluxos[0].atual.nodes[2].data.modo = "x"; },
    "atividade sem tempo": (b) => { delete b.clientes[0].fluxos[0].atual.nodes[2].data.tempoMinutos; },
    "atividade sem tipo e sem frequência": (b) => {
      const no = b.clientes[0].fluxos[0].atual.nodes[2];
      delete no.type;
      delete no.data.frequenciaMensal;
    },
    "posição incompleta": (b) => { delete b.clientes[0].fluxos[0].atual.nodes[0].position.y; },
    "conexão sem destino": (b) => { delete b.clientes[0].fluxos[0].atual.edges[0].target; },
  };
  for (const [nome, alterar] of Object.entries(casos)) {
    const copia = comoJSON(exemploBackup);
    alterar(copia);
    assert.notDeepEqual(validar(copia, backup), [], `esquema aceitou: ${nome}`);
    assert.equal(lerBackup(JSON.stringify(copia)).ok, false, `leitor aceitou: ${nome}`);
  }
});

test("a versão do cache em public/sw.js acompanha a versão do app", () => {
  const sw = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
  const versao = sw.match(/^const CACHE_VERSAO = "expert-flow-v(\d+\.\d+\.\d+)";$/m)?.[1];
  assert.ok(versao, "CACHE_VERSAO ausente");
  // Se ficar atrás do app, uma versão publicada não apareceria como "Nova versão disponível".
  assert.ok(versao.localeCompare(versaoApp, "en", { numeric: true }) >= 0, `sw.js em ${versao}, app em ${versaoApp}`);
});
