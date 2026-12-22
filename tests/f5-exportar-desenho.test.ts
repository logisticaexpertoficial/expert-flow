import { test } from "node:test";
import assert from "node:assert/strict";
import { nomeImagem } from "../src/lib/exportarDesenho.ts";

test("F5: nome do arquivo de imagem sem acento, espaço ou símbolo", () => {
  assert.equal(nomeImagem("Recebimento de Carga (Doca 2)", "atual", "svg"), "recebimento-de-carga-doca-2-atual.svg");
  assert.equal(nomeImagem("Separação", "proposto", "png"), "separacao-proposto.png");
  assert.equal(nomeImagem("???", "atual", "png"), "fluxo-atual.png");
});
