import { test } from "node:test";
import assert from "node:assert/strict";
import { formatarBRL, formatarBRLCanvas, formatarBRLCompacto, formatarHoras, formatarParaCampo, lerNumero, plural } from "../src/lib/formato.ts";

// Intl usa espaço não separável entre "R$" e o valor.
const limpar = (s: string) => s.replace(/\s/g, " ");

test("formatarBRL usa padrão brasileiro", () => {
  assert.equal(limpar(formatarBRL(1234.5)), "R$ 1.234,50");
  assert.equal(limpar(formatarBRL(0)), "R$ 0,00");
  assert.equal(limpar(formatarBRL(Number.NaN)), "R$ 0,00");
});

test("formatarHoras", () => {
  assert.equal(formatarHoras(12.25), "12,3 h");
});

test("lerNumero aceita vírgula e milhar", () => {
  assert.equal(lerNumero("85,50"), 85.5);
  assert.equal(lerNumero("1.234,5"), 1234.5);
  assert.equal(lerNumero("60"), 60);
  assert.equal(lerNumero("2.5"), 2.5);
  assert.equal(lerNumero(""), null);
  assert.equal(lerNumero("abc"), null);
});

test("plural formata contagens em PT-BR e usa singular apenas para um", () => {
  assert.equal(plural(0, "cargo", "cargos"), "0 cargos");
  assert.equal(plural(1, "cargo", "cargos"), "1 cargo");
  assert.equal(plural(2, "cargo", "cargos"), "2 cargos");
  assert.equal(plural(1234, "atividade", "atividades"), "1.234 atividades");
  assert.equal(plural(1.5, "vez", "vezes"), "1,5 vezes");
  assert.equal(plural(1, "vez", "vezes"), "1 vez");
  assert.equal(plural(Number.NaN, "cargo", "cargos"), "0 cargos");
});

test("Bloco 1: canvas compacto (≥ R$ 10 mil) com 1 casa decimal; abaixo, inteiro", () => {
  // Antes: 15.200 → "R$ 15 mil" (erro > 1%).
  assert.equal(formatarBRLCanvas(15200), "R$\u00a015,2\u00a0mil");
  assert.equal(formatarBRLCanvas(15000), "R$\u00a015\u00a0mil");
  assert.equal(formatarBRLCanvas(10000), "R$\u00a010\u00a0mil");
  assert.equal(formatarBRLCanvas(133_400), "R$\u00a0133,4\u00a0mil");
  assert.equal(formatarBRLCanvas(1_200_000), "R$\u00a01,2\u00a0mi");
  assert.equal(formatarBRLCanvas(-15200), "−R$\u00a015,2\u00a0mil");
  assert.equal(formatarBRLCanvas(9999), "R$\u00a09.999");
  assert.equal(formatarBRLCanvas(9999.6), "R$\u00a010\u00a0mil");
  // Limites de arredondamento não geram "1.000 mil".
  assert.equal(formatarBRLCompacto(999_960), "R$\u00a01\u00a0mi");
  assert.equal(formatarBRLCompacto(999_940), "R$\u00a0999,9\u00a0mil");
  assert.equal(formatarBRLCompacto(999.6), "R$\u00a01.000");
  assert.equal(formatarBRLCompacto(-0.4), "R$\u00a00");
  // Painéis/tooltips/relatório seguem com o valor completo.
  assert.equal(limpar(formatarBRL(15200)), "R$ 15.200,00");
});

test("lerNumero segue o padrão brasileiro: ponto com 3 dígitos é milhar", () => {
  // Regressão: "1.000" virava 1 e "1.200" virava 1,2, sem aviso, e o custo saía mil vezes menor.
  assert.equal(lerNumero("1.000"), 1000);
  assert.equal(lerNumero("1.200"), 1200);
  assert.equal(lerNumero("12.345,67"), 12345.67);
  assert.equal(lerNumero("1.234.567"), 1234567);
  assert.equal(lerNumero("R$ 1.200,50"), 1200.5);
  assert.equal(lerNumero("0.125"), 0.125);
  assert.equal(lerNumero("1.00"), 1);
  assert.equal(lerNumero("-50"), -50);
});

test("lerNumero recusa formatos ambíguos ou que não são número", () => {
  for (const t of ["1.2.3", "12.34,5", "1,2,3", "1e5", "0x10", "Infinity", "10 abc", "-"]) assert.equal(lerNumero(t), null, t);
});

test("formatarParaCampo e lerNumero são inversos", () => {
  for (const n of [0, 0.5, 2.125, 1000, 1234.56, 99999999]) assert.equal(lerNumero(formatarParaCampo(n)), n);
  assert.equal(formatarParaCampo(1000), "1.000");
  assert.equal(formatarParaCampo(null), "");
});
