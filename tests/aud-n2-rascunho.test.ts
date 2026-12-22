import test from "node:test";
import assert from "node:assert/strict";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { lerRascunho } from "../src/lib/rascunho.ts";

const nomes = (texto: string) => {
  const c = criarDadosExemplo().clientes[0];
  const r = lerRascunho(texto, c) as unknown as { passos: { nome?: string; label?: string; texto?: string }[] };
  return JSON.stringify(r);
};

test("N2: palavras terminadas em 'o'/'a' depois de acento não perdem a letra final antes de [Cargo]", () => {
  for (const [entrada, esperado] of [
    ["Receber caminhão [Conferente]", "caminhão"],
    ["Fazer a separação [Separador]", "separação"],
    ["Conferir a expedição [Conferente]", "expedição"],
    ["Registrar devolução [Analista]", "devolução"],
  ] as const) {
    const saida = nomes(entrada);
    assert.ok(saida.includes(esperado), `${entrada} → ${saida}`);
    assert.ok(!saida.includes(esperado.slice(0, -1) + '"') && !saida.includes(esperado.slice(0, -1) + "["), `perdeu a letra: ${saida}`);
  }
});

test("N2: o artigo isolado antes de [Cargo] continua saindo do nome da atividade", () => {
  const saida = nomes("o [Conferente] confere a nota");
  assert.ok(!/"o \[|\bo \[Conferente/.test(saida), saida);
});
