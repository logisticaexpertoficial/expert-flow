import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

// Auditoria #7: tokens de cor, tipografia e raio vivem no tailwind.config.js; a interface não usa valores soltos.
const require = createRequire(import.meta.url);
const cfg = require("../tailwind.config.js");

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? arquivos(p) : /\.tsx$/.test(p) ? [p] : [];
  });
}
const fontes = arquivos("src").map((p) => ({ p, s: readFileSync(p, "utf8") }));

test("tokens existem no tema", () => {
  const e = cfg.theme.extend;
  for (const k of ["micro", "cartao", "destaque"]) assert.ok(e.fontSize[k], k);
  assert.ok(e.colors.economia.DEFAULT && e.colors.economia.fundo && e.colors.aumento.DEFAULT);
  assert.ok(e.borderRadius.controle && e.borderRadius.cartao);
});

test("sem tamanhos de fonte soltos em px nem raios fora da escala", () => {
  for (const { p, s } of fontes) {
    assert.doesNotMatch(s, /text-\[\d+(\.\d+)?px\]/, `${p}: use os tokens de fonte`);
    assert.doesNotMatch(s, /(?<![\w-])rounded-(sm|2xl|3xl)(?![\w-])/, `${p}: raio fora da escala`);
    assert.doesNotMatch(s, /(?<![\w-])rounded(?=[ "`'])/, `${p}: use rounded-md`);
    assert.doesNotMatch(s, /text-emerald-(700|800)|bg-emerald-50(?![\d])/, `${p}: use os tokens de economia`);
  }
});

test("número-herói: totais dos painéis usam a mesma classe", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  assert.match(css, /\.numero-heroi/);
  for (const f of ["PainelEtapa", "PainelFluxo", "Recursos", "VisaoCliente"]) {
    assert.match(readFileSync(`src/components/${f}.tsx`, "utf8"), /numero-heroi/, f);
  }
});

test("relatório: páginas dos desenhos do fluxo saem em A4 paisagem", () => {
  assert.match(readFileSync("src/app/globals.css", "utf8"), /@page desenho[\s\S]*A4 landscape/);
  const rel = readFileSync("src/components/RelatorioConsultoria.tsx", "utf8");
  assert.equal((rel.match(/quebraAntes paisagem>/g) ?? []).length, 2);
});
