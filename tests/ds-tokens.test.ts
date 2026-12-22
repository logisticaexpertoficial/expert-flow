import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? arquivos(p) : /\.(tsx|ts)$/.test(n) ? [p] : [];
  });
}
const fontes = arquivos("src").map((p) => [p, readFileSync(p, "utf8")] as const);

function lum(h: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contraste = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test("DS: 11 px usa o token text-micro, não valor solto", () => {
  const soltos = fontes.filter(([, s]) => /text-\[11px\]/.test(s)).map(([p]) => p);
  assert.deepEqual(soltos, []);
});

test("DS: interface usa gray; slate fica só nos relatórios impressos", () => {
  const permitidos = /Relatorio|MarcaConsultor|GraficoCapa|DesenhoExportavel|DetalheDesenho|compartilhar/;
  const fora = fontes.filter(([p, s]) => !permitidos.test(p) && /\b(text|bg|border|ring)-slate-\d/.test(s)).map(([p]) => p);
  assert.deepEqual(fora, []);
});

test("DS: texto cinza-500/vermelho-600 não fica sobre fundo cinza-100, azul-50 ou vermelho-50 (contraste < 4,5:1)", () => {
  assert.ok(contraste("#6b7280", "#f3f4f6") < 4.5, "premissa: o par realmente falha");
  const ruins = fontes.flatMap(([p, s]) => s.split("\n").map((l, i) => [p, i + 1, l] as const))
    .filter(([, , l]) => /(?<![:\w-])text-(gray-500|slate-500|red-600)\b/.test(l) && /(?<![:\w-])bg-(gray-100|blue-50|red-50)\b/.test(l))
    .map(([p, i]) => `${p}:${i}`);
  assert.deepEqual(ruins, []);
});

test("DS: cores de texto da escala (gray-600/700, red-700, blue-700, emerald-700, amber-700) passam 4,5:1 em branco e cinza-100", () => {
  for (const fg of ["#4b5563", "#374151", "#b91c1c", "#1d4ed8", "#047857", "#b45309"]) {
    for (const bg of ["#ffffff", "#f3f4f6"]) assert.ok(contraste(fg, bg) >= 4.5, `${fg} sobre ${bg}`);
  }
});

test("DS: o anel de foco é definido uma única vez (src/lib/foco.ts)", () => {
  const locais = fontes.filter(([p, s]) => !p.endsWith("lib/foco.ts") && /const foco\w* = [`"][^`"]*focus-visible:ring/.test(s)).map(([p]) => p);
  assert.deepEqual(locais, []);
});

test("DS: os modais de Rascunho e Modelos usam o hook que prende e devolve o foco", () => {
  for (const f of ["RascunhoDialog", "ModelosDialog"]) {
    const s = readFileSync(`src/components/${f}.tsx`, "utf8");
    assert.match(s, /useFocoNoModal\(/, f);
  }
  const hook = readFileSync("src/components/useFocoNoModal.ts", "utf8");
  assert.match(hook, /origem\?\.isConnected/);
  assert.match(hook, /key !== "Tab"/);
});

test("DS: toda coluna de tabela tem scope e toda tabela tem nome acessível", () => {
  const semScope: string[] = [], semNome: string[] = [];
  for (const [p, s] of fontes) {
    for (const m of s.matchAll(/<th(?![a-zA-Z])(?![^>]*\bscope=)/g)) semScope.push(`${p}@${m.index}`);
    for (const m of s.matchAll(/<table\b[^>]*>/g)) if (!/aria-label/.test(m[0])) semNome.push(`${p}@${m.index}`);
  }
  assert.deepEqual(semScope, []);
  assert.deepEqual(semNome, []);
});

test("DS: sombras seguem a escala (sm, lg, 2xl) — sem shadow-md nem shadow-xl", () => {
  const fora = fontes.filter(([, s]) => /\bshadow-(md|xl)\b/.test(s)).map(([p]) => p);
  assert.deepEqual(fora, []);
});
