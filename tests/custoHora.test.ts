import assert from "node:assert/strict";
import { test } from "node:test";
import { calcularCustoHora } from "../src/lib/custoHora.ts";

test("salário com encargos e horas mensais sugere custo sem arredondamento antecipado", () => {
  assert.equal(calcularCustoHora(4400, 50, 220), 30);
  assert.equal(calcularCustoHora(1000, 0, 220), 1000 / 220);
  assert.equal(calcularCustoHora(0, 0, 220), 0);
  assert.ok(Math.abs(calcularCustoHora(3000, 120, 100)! - 66) < 1e-10);
});

test("custo/hora rejeita campos vazios, negativos, horas zero e resultados não finitos", () => {
  for (const valores of [[null, 0, 220], [100, null, 220], [100, 0, null], [-1, 0, 220], [100, -1, 220], [100, 0, 0], [100, 0, -1], [NaN, 0, 220], [100, Infinity, 220], [100, 0, Infinity], [Number.MAX_VALUE, 100, 1]]) {
    assert.equal(calcularCustoHora(...valores as [number | null, number | null, number | null]), null);
  }
});
