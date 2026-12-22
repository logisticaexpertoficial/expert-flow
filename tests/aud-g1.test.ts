import { test } from "node:test";
import assert from "node:assert/strict";
import { separarClientesIntegro } from "../src/lib/migracao.ts";
import { criarCliente } from "../src/lib/operacoes.ts";
import { regraBackup } from "../src/lib/lembreteBackup.ts";

test("recuperação interpreta cópia do texto JSON e preserva o original e os inválidos", () => {
  const valido = criarCliente("[TESTE] Texto íntegro");
  const invalido = { ...criarCliente("[TESTE] Texto inválido"), nome: 42 };
  const original = JSON.stringify({ versao: 3, clientes: [valido, invalido] }, null, 2) + "\n";
  const r = separarClientesIntegro(original);
  assert.deepEqual(r, separarClientesIntegro(JSON.parse(original)));
  assert.equal(r.dados.clientes[0].id, valido.id);
  assert.deepEqual(r.invalidos[0].cliente, invalido);
  assert.equal(original, JSON.stringify({ versao: 3, clientes: [valido, invalido] }, null, 2) + "\n");
});

test("recuperação informa JSON inválido sem alterar o texto original", () => {
  const original = '{ "clientes": [';
  assert.throws(() => separarClientesIntegro(original), /JSON válido.*original permanece intacto/);
  assert.equal(original, '{ "clientes": [');
});

test("recuperação separa cliente íntegro e preserva inválido bruto sem mutação", () => {
  const valido = criarCliente("[TESTE] Íntegro");
  const invalido = { ...criarCliente("[TESTE] Inválido"), nome: 42 };
  const bruto = { versao: 3, clientes: [valido, invalido] };
  const antes = JSON.stringify(bruto);
  const r = separarClientesIntegro(bruto);
  assert.equal(r.dados.clientes.length, 1);
  assert.equal(r.dados.clientes[0].id, valido.id);
  assert.equal(r.invalidos[0].cliente, invalido);
  assert.ok(r.invalidos[0].erros.length);
  assert.equal(JSON.stringify(bruto), antes);
});
test("backup: nunca, três e oito dias; sem alterações não avisa", () => {
  const agora = Date.parse("2026-11-11T12:00:00Z");
  assert.equal(regraBackup(null, true, agora).avisar, true);
  assert.equal(regraBackup(null, true, agora).titulo, "Último backup: nunca");
  assert.equal(regraBackup("2026-11-04T12:00:00Z", true, agora).avisar, true);
  assert.equal(regraBackup("2026-11-08T12:00:00Z", true, agora).avisar, false);
  assert.equal(regraBackup("2026-11-08T12:00:00Z", true, agora).titulo, "Último backup: há 3 dias");
  assert.equal(regraBackup("2026-11-03T12:00:00Z", true, agora).avisar, true);
  assert.equal(regraBackup(null, false, agora).avisar, false);
});

test("recuperação põe identificador duplicado em quarentena e mantém a lista válida", () => {
  const cliente = criarCliente("[TESTE] Identificador repetido");
  const repetido = { ...cliente, nome: "[TESTE] Cópia com o mesmo id" };
  const r = separarClientesIntegro({ versao: 3, clientes: [cliente, repetido] });
  assert.equal(r.dados.clientes.length, 1);
  assert.equal(r.invalidos[0].cliente, repetido);
  assert.match(r.invalidos[0].erros[0], /clientes\[1\].id: identificador duplicado/);
});
