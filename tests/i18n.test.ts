import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { en } from "../src/lib/i18n/en.ts";
import { definirIdiomaAtivo, detectarIdiomaInicial, IDIOMA_PADRAO, idiomaAtivo, t, traduzir, type Chave } from "../src/lib/i18n/index.ts";
import { MODELOS_EN, textoModelo } from "../src/lib/i18n/modelosEn.ts";
import { ptBR } from "../src/lib/i18n/ptBR.ts";
import { MODELOS } from "../src/lib/modelos.ts";
import { expandirPtBR } from "./fontePtBR.ts";

const pt = ptBR as Record<string, string>;
const ingles = en as Record<string, string>;
// Montadas por código: o próprio arquivo de teste também não pode conter as siglas.
const siglas = new RegExp(`\\b(?:${[[97, 112, 105, 99, 115], [97, 115, 99, 109], [115, 99, 111, 114]].map((c) => String.fromCharCode(...c)).join("|")})\\b`, "i");
const marcas = (texto: string) => [...new Set(texto.match(/\{\w+\}/g) ?? [])].sort();

afterEach(() => definirIdiomaAtivo(IDIOMA_PADRAO));

test("catálogos: as mesmas chaves em pt-BR e em inglês, sem falta nem sobra", () => {
  assert.ok(Object.keys(pt).length > 500);
  assert.deepEqual(Object.keys(pt).filter((k) => !(k in ingles)), [], "faltam em en");
  assert.deepEqual(Object.keys(ingles).filter((k) => !(k in pt)), [], "sobram em en");
});

test("catálogos: nenhum valor vazio nem sigla proibida", () => {
  for (const [nome, catalogo] of [["ptBR", pt], ["en", ingles]] as const) {
    assert.deepEqual(Object.keys(catalogo).filter((k) => typeof catalogo[k] !== "string" || !catalogo[k].trim()), [], `vazias em ${nome}`);
    assert.deepEqual(Object.keys(catalogo).filter((k) => siglas.test(catalogo[k])), [], `siglas em ${nome}`);
  }
});

test("catálogos: cada texto usa as mesmas variáveis nos dois idiomas", () => {
  assert.deepEqual(Object.keys(pt).filter((k) => marcas(pt[k]).join() !== marcas(ingles[k] ?? "").join()), []);
});

test("interpolação: troca as variáveis nos dois idiomas, uma passada só, e mantém a marca sem valor", () => {
  const vars = { n: 3, total: 8 };
  assert.equal(traduzir("pt-BR", "leitura.semTempo", vars), "3 de 8 atividades sem tempo no texto: ficam com custo incompleto até você preencher.");
  const emIngles = traduzir("en", "leitura.semTempo", vars);
  assert.match(emIngles, /3/);
  assert.match(emIngles, /8/);
  assert.doesNotMatch(emIngles, /[{}]/);
  // O nome digitado pela pessoa não é interpretado como variável.
  assert.equal(traduzir("pt-BR", "leitura.semTempo", { n: "{total}", total: 8 }).startsWith("{total} de 8 "), true);
  assert.equal(traduzir("pt-BR", "leitura.semTempo", { n: 0 }).startsWith("0 de {total} "), true);
});

test("fallback: chave ausente em inglês sai em pt-BR, também com variáveis", () => {
  const { "comum.excluir": _fora, "leitura.semTempo": _fora2, ...incompleto } = ingles;
  void _fora;
  void _fora2;
  const catalogo = incompleto as Partial<Record<Chave, string>>;
  assert.equal(traduzir("en", "comum.excluir", undefined, catalogo), ptBR["comum.excluir"]);
  assert.match(traduzir("en", "leitura.semTempo", { n: 1, total: 2 }, catalogo), /^1 de 2 atividades/);
  assert.equal(traduzir("en", "comum.cancelar", undefined, catalogo), en["comum.cancelar"]);
  assert.notEqual(en["comum.excluir"], ptBR["comum.excluir"]);
});

test("idioma inicial: escolha salva vence; sem ela, só o navegador em inglês muda o padrão", () => {
  assert.equal(IDIOMA_PADRAO, "pt-BR");
  for (const navegador of [null, undefined, "", [], "pt-BR", ["pt-BR", "en-US"]]) assert.equal(detectarIdiomaInicial(null, navegador), "pt-BR");
  for (const navegador of ["en", "en-US", "EN-gb", ["en"], ["en-US", "pt-BR"]]) assert.equal(detectarIdiomaInicial(null, navegador), "en");
  assert.equal(detectarIdiomaInicial("pt-BR", ["en-US"]), "pt-BR");
  assert.equal(detectarIdiomaInicial("en", ["pt-BR"]), "en");
  for (const outro of ["es", "es-MX", "fr", "fr-FR", ["es", "en"]]) assert.equal(detectarIdiomaInicial(null, outro), "pt-BR");
  // Valor desconhecido no armazenamento não conta como escolha.
  assert.equal(detectarIdiomaInicial("xx", "en-US"), "en");
  assert.equal(detectarIdiomaInicial("xx", "pt-BR"), "pt-BR");
});

test("idioma ativo: as mensagens de src/lib seguem a troca e o padrão é pt-BR", () => {
  assert.equal(idiomaAtivo(), "pt-BR");
  assert.equal(t("comum.excluir"), ptBR["comum.excluir"]);
  definirIdiomaAtivo("en");
  assert.equal(t("comum.excluir"), en["comum.excluir"]);
});

test("os 9 modelos têm título e descrição em inglês, sem siglas proibidas", () => {
  assert.equal(MODELOS.length, 9);
  assert.deepEqual(Object.keys(MODELOS_EN).sort(), MODELOS.map((m) => m.id).sort());
  for (const m of MODELOS) {
    const texto = textoModelo(m, "en");
    assert.ok(texto.nome.trim() && texto.descricao.trim() && texto.area.trim(), m.id);
    assert.notEqual(texto.descricao, m.descricao, m.id);
    assert.doesNotMatch(Object.values(texto).join(" "), siglas, m.id);
    assert.equal(textoModelo(m, "pt-BR").nome, m.nome);
  }
});

test("expandirPtBR: devolve ao código-fonte o texto em pt-BR, em cada forma de uso", () => {
  assert.equal(expandirPtBR('<b title={t("comum.excluir")}>{t("comum.excluir")}</b>'), '<b title="Excluir">Excluir</b>');
  assert.equal(expandirPtBR('`${t("comum.excluir")} ${nome}`'), "`Excluir ${nome}`");
  assert.equal(expandirPtBR('{ rotulo: t("fluxo.excluir"), x: 1 }'), '{ rotulo: "Excluir fluxo", x: 1 }');
  assert.equal(expandirPtBR('avisar(t("leitura.semFrequencia", { n: f(a, b) }))'), "avisar(`${f(a, b)} atividade(s) sem frequência: ficam com custo incompleto até você preencher.`)");
  assert.equal(expandirPtBR('<T k="comum.excluir" />'), "Excluir");
  assert.equal(expandirPtBR('t("chave.que.nao.existe") + outro("comum.excluir")'), 't("chave.que.nao.existe") + outro("comum.excluir")');
});
