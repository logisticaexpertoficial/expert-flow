import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { consolidadoComecaAberto } from "../src/lib/consolidado.ts";

// GAP 7: em 1024 px o consolidado começa em 1 linha e os itens à direita do cabeçalho não se sobrepõem.
const ler = (caminho: string) => readFileSync(new URL(caminho, import.meta.url), "utf8");

test("consolidado começa aberto só a partir de 1280 px e nunca no celular", () => {
  assert.equal(consolidadoComecaAberto(1024, false), false);
  assert.equal(consolidadoComecaAberto(1279, false), false);
  assert.equal(consolidadoComecaAberto(1280, false), true);
  assert.equal(consolidadoComecaAberto(1920, false), true);
  assert.equal(consolidadoComecaAberto(1920, true), false);
  assert.match(ler("../src/components/ConsolidadoFluxo.tsx"), /useState\(\(\) => consolidadoComecaAberto\(window\.innerWidth, ehCelular\(\)\)\)/);
});

test("abaixo de 2xl (Tabela) e de xl (Entregar) viram só ícone sem perder o nome acessível nem o rótulo no celular", () => {
  assert.match(ler("../src/components/BarraFluxo.tsx"), /<span className="sm:max-2xl:sr-only">Tabela<\/span>/);
  const entregar = ler("../src/components/CompartilharFluxo.tsx");
  assert.match(entregar, /<span className="sm:max-xl:sr-only">Entregar<\/span>/);
  assert.match(entregar, /aria-label="Entregar ao cliente"/);
});

test("salvamento abaixo de 2xl: ponto de estado com title e último backup; erro segue escrito em linha própria", () => {
  const pagina = ler("../src/app/page.tsx");
  assert.ok(pagina.includes("title={`${textoSalvamento}. ${regraBackup(ultimoBackup, false).titulo}`}"));
  assert.match(pagina, /<span className="sm:max-2xl:sr-only">\{textoSalvamento\}<\/span>/);
  assert.match(pagina, /\) : textoSalvamento\}/, "erro e 'Salvando…' não usam sr-only");
  // Teste de 23/12: quebra de linha em qualquer largura (antes só abaixo de xl): ocultar a navegação não cria rolagem horizontal.
  assert.match(pagina, /<header [^>]*flex flex-wrap/);
  assert.ok(pagina.includes(`!nav ? "max-2xl:max-w-[11rem]"`));
  // A barra do fluxo tem base 0 e não empurra o nome do cliente: sem este teto ela transborda sobre o salvamento.
  assert.match(pagina, /max-xl:max-w-\[7rem\]/);
  assert.match(pagina, /text-red-600 font-semibold max-xl:basis-full/);
});
