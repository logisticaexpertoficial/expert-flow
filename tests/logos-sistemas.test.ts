import { test } from "node:test";
import assert from "node:assert/strict";
import { resumirLogos } from "../src/lib/logos-sistemas.ts";
import type { Sistema } from "../src/lib/tipos.ts";

test("resumo dos logos: vazio, abaixo do limite, limite e excedentes sem perder vínculos", () => {
  const sistemas: Sistema[] = Array.from({ length: 6 }, (_, i) => ({
    id: String(i), nome: `Sistema ${i}`, logo: null, custoMensal: 0, custoPorUso: null,
  }));
  for (const quantidade of [0, 1, 3, 4, 6]) {
    const entrada = sistemas.slice(0, quantidade);
    const antes = [...entrada];
    const { visiveis, restantes } = resumirLogos(entrada);
    assert.equal(visiveis.length, Math.min(3, quantidade));
    assert.equal(restantes.length, Math.max(0, quantidade - 3));
    assert.deepEqual([...visiveis, ...restantes], antes);
    assert.deepEqual(entrada, antes);
  }
});
