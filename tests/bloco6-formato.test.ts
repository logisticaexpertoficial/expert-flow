import { test } from "node:test";
import assert from "node:assert/strict";
import { formatarBRL, formatarBRLCompacto, formatarBRLCanvas, formatarPercentual } from "../src/lib/formato.ts";

const legivel = (s: string) => s.replace(/\u00a0/g, " ");

test("BRL compacto canônico: limites, mil/mi, negativos e entradas inválidas", () => {
  for (const [valor, esperado] of [
    [9999, "R$ 9.999"], [10000, "R$ 10 mil"], [12300, "R$ 12,3 mil"],
    [1200000, "R$ 1,2 mi"], [999960, "R$ 1 mi"], [-12300, "−R$ 12,3 mil"],
    [-9999, "−R$ 9.999"], [-0.4, "R$ 0"], [0, "R$ 0"], [NaN, "R$ 0"], [Infinity, "R$ 0"],
  ] as const) assert.equal(legivel(formatarBRLCompacto(valor)), esperado);
  assert.equal(formatarBRLCanvas, formatarBRLCompacto);
});

test("moeda e período não têm espaços separáveis, com precisão fora do canvas", () => {
  for (const periodo of ["mês", "ciclo", "h", "ano"] as const) {
    for (const helper of [formatarBRLCompacto, formatarBRLCanvas, formatarBRL]) {
      const texto = helper(12345.67, periodo);
      assert.ok(texto.endsWith(`/${periodo}`));
      assert.ok(texto.includes("\u00a0"));
      assert.doesNotMatch(texto, /[ \t\r\n]/);
    }
  }
  assert.equal(legivel(formatarBRL(12345.67, "mês")), "R$ 12.345,67/mês");
  assert.equal(legivel(formatarBRL(-12)), "−R$ 12,00");
});

test("percentual em PT-BR com menos correto", () => {
  assert.equal(formatarPercentual(-12), "−12%");
  assert.equal(formatarPercentual(12.3), "12,3%");
  assert.equal(formatarPercentual(NaN), "0%");
  assert.equal(formatarPercentual(-0.001), "0%");
});
