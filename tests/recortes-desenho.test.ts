import { test } from "node:test";
import assert from "node:assert/strict";
import { LARGURA_CAIXA } from "../src/lib/desenho.ts";
import { recortesDoDesenho } from "../src/lib/recortesDesenho.ts";

test("desenho que já cabe na página não é repetido", () => {
  assert.deepEqual(recortesDoDesenho(1200), []);
});

test("faixas cobrem o desenho inteiro e nenhum card aparece só cortado", () => {
  for (const largura of [1301, 2000, 3150, 9000]) {
    const faixas = recortesDoDesenho(largura);
    assert.equal(faixas[0].x, 0);
    const ultima = faixas.at(-1)!;
    assert.ok(Math.abs(ultima.x + ultima.largura - largura) < 1e-6);
    for (let x = 0; x + LARGURA_CAIXA <= largura; x += 7)
      assert.ok(faixas.some((f) => f.x <= x + 1e-6 && f.x + f.largura >= x + LARGURA_CAIXA - 1e-6), `card em ${x} de ${largura}`);
  }
});
