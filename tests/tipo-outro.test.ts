import assert from "node:assert/strict";
import { test } from "node:test";
import { duplicarRecurso, MAX_TIPO_PERSONALIZADO, novoRecurso, rotuloTipoRecurso } from "../src/lib/recursos.ts";
import { validarCliente } from "../src/lib/validacao.ts";

// v0.5.8 — tipo "Outro" com texto livre (tipoPersonalizado).

test("rótulo: Outro com texto mostra o texto; sem texto mostra 'Outro'; tipo sugerido ignora o texto", () => {
  assert.equal(rotuloTipoRecurso({ tipo: "outro", tipoPersonalizado: "  Reach truck " }), "Reach truck");
  assert.equal(rotuloTipoRecurso({ tipo: "outro", tipoPersonalizado: "   " }), "Outro");
  assert.equal(rotuloTipoRecurso({ tipo: "outro" }), "Outro");
  assert.equal(rotuloTipoRecurso({ tipo: "doca", tipoPersonalizado: "Reach truck" }), "Doca");
});

test("validação preserva o tipo personalizado, corta no limite e não cria o campo em dados antigos", () => {
  const longo = "x".repeat(MAX_TIPO_PERSONALIZADO + 20);
  const r = validarCliente({
    id: "c", nome: "C", cargos: [], sistemas: [], fluxos: [],
    recursos: [
      { id: "r1", nome: "[TESTE] A", tipo: "outro", tipoPersonalizado: "Empilhadeira a gás" },
      { id: "r2", nome: "[TESTE] B", tipo: "outro", tipoPersonalizado: longo },
      { id: "r3", nome: "[TESTE] C", tipo: "doca" },
    ],
  });
  assert.ok(r.ok, JSON.stringify(!r.ok && r.erros));
  assert.equal(r.valor.recursos[0].tipoPersonalizado, "Empilhadeira a gás");
  assert.equal(r.valor.recursos[1].tipoPersonalizado?.length, MAX_TIPO_PERSONALIZADO);
  assert.equal("tipoPersonalizado" in r.valor.recursos[2], false);
});

test("tipo personalizado inválido (não texto) é rejeitado", () => {
  const r = validarCliente({ id: "c", nome: "C", cargos: [], sistemas: [], fluxos: [], recursos: [{ id: "r1", nome: "A", tipo: "outro", tipoPersonalizado: 42 }] });
  assert.equal(r.ok, false);
});

test("duplicar preserva o tipo personalizado", () => {
  const base = { ...novoRecurso("r1", 1), tipo: "outro" as const, tipoPersonalizado: "Reach truck" };
  const copia = duplicarRecurso(base, "r2");
  assert.equal(copia.tipo, "outro");
  assert.equal(copia.tipoPersonalizado, "Reach truck");
  assert.equal(rotuloTipoRecurso(copia), "Reach truck");
});
