import { test } from "node:test";
import assert from "node:assert/strict";
import { dimensoesLogo, LIMITE_DATA_URL_LOGO, logoValido } from "../src/lib/logo.ts";

test("logo: reduz para no máximo 128 px mantendo a proporção", () => {
  assert.deepEqual(dimensoesLogo(1024, 512), { largura: 128, altura: 64 });
  assert.deepEqual(dimensoesLogo(300, 900), { largura: 43, altura: 128 });
  assert.deepEqual(dimensoesLogo(128, 128), { largura: 128, altura: 128 });
});

test("logo: imagem pequena não é ampliada; tamanho inválido vira 0", () => {
  assert.deepEqual(dimensoesLogo(40, 20), { largura: 40, altura: 20 });
  assert.deepEqual(dimensoesLogo(5000, 1), { largura: 128, altura: 1 });
  assert.deepEqual(dimensoesLogo(0, 100), { largura: 0, altura: 0 });
  assert.deepEqual(dimensoesLogo(Number.NaN, 100), { largura: 0, altura: 0 });
});

test("logo: só aceita data URL png/jpeg/webp dentro do limite", () => {
  assert.equal(logoValido("data:image/png;base64,iVBORw0KGgo="), true);
  assert.equal(logoValido("data:image/jpeg;base64,/9j/4AAQ"), true);
  assert.equal(logoValido("data:image/webp;base64,UklGRg=="), true);
  assert.equal(logoValido("data:image/svg+xml;base64,PHN2Zz4="), false);
  assert.equal(logoValido("https://exemplo.com/logo.png"), false);
  assert.equal(logoValido("data:image/png;base64,abc def"), false);
  assert.equal(logoValido(null), false);
  assert.equal(logoValido("data:image/png;base64," + "A".repeat(LIMITE_DATA_URL_LOGO)), false);
});
