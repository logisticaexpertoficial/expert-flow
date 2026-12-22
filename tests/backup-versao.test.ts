import { test } from "node:test";
import assert from "node:assert/strict";
import { gerarBackup, avisoVersaoBackup, lerBackup } from "../src/lib/backup.ts";
import { criarCliente } from "../src/lib/operacoes.ts";
import { versaoApp } from "../src/lib/versao.ts";

test("backup registra versão do app e avisa sem impedir leitura de versão mais nova", () => {
  const b = gerarBackup([criarCliente("[TESTE] Versão")], "tudo");
  assert.equal(b.appVersao, versaoApp);
  for (const appVersao of ["0.7.0", versaoApp, undefined, "inválida"]) {
    const texto = JSON.stringify({ ...b, appVersao });
    assert.equal(avisoVersaoBackup(texto), null);
    assert.equal(lerBackup(texto).ok, true);
  }
  for (const appVersao of ["0.8.1", "0.9.0", "1.0.0"]) {
    const texto = JSON.stringify({ ...b, appVersao });
    assert.match(avisoVersaoBackup(texto)!, /versão mais nova/);
    assert.equal(lerBackup(texto).ok, true);
  }
  assert.equal(avisoVersaoBackup("{"), null);
});
