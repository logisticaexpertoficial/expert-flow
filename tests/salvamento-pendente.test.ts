import { test } from "node:test";
import assert from "node:assert/strict";
import { guardarPendente, lerPendente, limparPendente } from "../src/lib/storage.ts";
import type { DadosApp } from "../src/lib/tipos.ts";

// Edição feita < 400 ms antes de fechar a aba: cópia síncrona em localStorage, recuperada na próxima abertura.
function chaveiro(falhaAoGravar = false) {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (falhaAoGravar) throw new Error("QuotaExceededError");
      m.set(k, v);
    },
    removeItem: (k: string) => void m.delete(k),
    m,
  };
}
const dados = { versao: 3, clientes: [{ id: "c1", nome: "X" }] } as unknown as DadosApp;

test("pendente: guardar → ler devolve os mesmos dados; limpar apaga", () => {
  const s = chaveiro();
  assert.equal(lerPendente(s), undefined);
  assert.equal(guardarPendente(dados, s), true);
  assert.deepEqual(lerPendente(s), JSON.parse(JSON.stringify(dados)));
  limparPendente(s);
  assert.equal(lerPendente(s), undefined);
});

test("pendente: cota cheia ou JSON corrompido não quebram (devolve false/undefined)", () => {
  assert.equal(guardarPendente(dados, chaveiro(true)), false);
  const s = chaveiro();
  s.setItem("opsbp:pendente:v1", "{quebrado");
  assert.equal(lerPendente(s), undefined);
});
